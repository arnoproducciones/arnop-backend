'use strict'

const { mkSetClientPlanInformation } = require('../../../mikrotik/mkSetClientPlanInformation')

module.exports = {
  async serversidecuts(ctx) {
    const body = ctx.request?.body?.data || {}

    const cityRaw = (body.city || '').toString()
    const cityName = cityRaw.trim().toUpperCase()

    const kick = !!body.kick
    const codesInput = Array.isArray(body.services) ? body.services : []
    const currentBillingPeriod = body.currentBillingPeriod
    const billingmonth = body.billingmonth
    const billingyear = body.billingyear
    const operator = body.operator

    const requestedMode = (body.mode || 'CUT_ONLY').toString().trim().toUpperCase()
    const isMariquita = cityName === 'MARIQUITA'
    const shouldApplyMikrotikCut = cityName === 'FRESNO' || cityName === 'PADUA'

    // Mariquita siempre solo mora administrativa
    const mode = isMariquita ? 'MARK_DEBT' : requestedMode

    const codes = [...new Set(
      codesInput
        .map(c => (c ?? '').toString().trim())
        .filter(Boolean)
    )]

    const processCodesSuccess = []
    const processCodesWithErrors = []

    const summary = {
      mode,
      city: cityRaw,
      totalCodesReceived: codesInput.length,
      totalUniqueCodes: codes.length,
      notFound: 0,
      alreadyInDebt: 0,
      toMarkInDebt: 0,
      processed: 0,
      skippedNotInDebtForCutOnly: 0,
      mikrotikApplied: 0,
      mikrotikErrors: 0
    }

    // 1) Buscar ciudad + mikrotiks
    const citySearch = await strapi.service('api::city.city').find({
      filters: { name: cityRaw },
      populate: ['mikrotiks']
    })

    if (!citySearch || citySearch.pagination?.total === 0) {
      ctx.status = 400
      return {
        status: 'error',
        message: 'No existe la ciudad',
        summary
      }
    }

    const searchCity = citySearch.results[0]

    // 2) Billing period en proceso
    if (currentBillingPeriod) {
      await updateBillingPeriod({
        currentBillingPeriod,
        errors: 0,
        errorList: [],
        successes: 0,
        summary,
        finished: false
      })
    }

    // 3) Buscar TODOS los servicios de esos códigos en esa ciudad
    const servicesSearch = await strapi.service('api::service.service').find({
      filters: {
        $and: [
          { code: { $in: codes } },
          { city: { id: searchCity.id } }
        ]
      },
      populate: ['debtmovements', 'clienttype'],
      pagination: { pageSize: 10000 },
      sort: 'createdAt:desc'
    })

    const foundServices = servicesSearch?.results || []

    // Map code -> array de servicios
    const byCode = new Map()
    for (const svc of foundServices) {
      if (!byCode.has(svc.code)) byCode.set(svc.code, [])
      byCode.get(svc.code).push(svc)
    }

    // 4) No encontrados
    for (const code of codes) {
      if (!byCode.has(code)) {
        summary.notFound += 1
        processCodesWithErrors.push({
          code,
          error: 'No existe el código en esta ciudad'
        })
      }
    }

    const newClientPlan = 'Desconectados'

    // 5) Procesar TODOS los servicios por cada código
    for (const code of codes) {
      const servicesForCode = byCode.get(code)

      if (!servicesForCode || servicesForCode.length === 0) {
        await updateBillingPeriod({
          currentBillingPeriod,
          errors: processCodesWithErrors.length,
          errorList: processCodesWithErrors,
          successes: processCodesSuccess.length,
          summary,
          finished: false
        })
        continue
      }

      for (const service of servicesForCode) {
        const serviceIsInDebt = !!service.indebt
        const serviceTypeName = (service.clienttype?.name || service.name || '').toString().trim().toUpperCase()
        const isInternetService = serviceTypeName === 'INTERNET'

        // CUT_ONLY = solo trabajar los que YA están en mora
        if (mode === 'CUT_ONLY' && !serviceIsInDebt) {
          summary.skippedNotInDebtForCutOnly += 1
          continue
        }

        // ✅ Mejora 1: si ya está en mora, NO reprocesar
        if (serviceIsInDebt) {
          summary.alreadyInDebt += 1
          processCodesWithErrors.push({
            code: service.code,
            serviceId: service.id,
            serviceType: serviceTypeName,
            error: 'Servicio ya está en mora, proceso omitido'
          })
          continue
        }

        summary.toMarkInDebt += 1

        // 5.1 Crear movimiento de deuda
        try {
          await strapi.service('api::debtmovement.debtmovement').create({
            data: {
              city: searchCity.id,
              isindebt: true,
              isretired: false,
              isBulkDx: true,
              service: service.id,
              comment: 'CORTE MORA EN LOTE',
              technician: operator
            }
          })
        } catch (err) {
          processCodesWithErrors.push({
            code: service.code,
            serviceId: service.id,
            serviceType: serviceTypeName,
            error: 'Error creando movimiento de deuda'
          })
          continue
        }

        // 5.2 Marcar mora + periodo
        try {
          await strapi.service('api::service.service').update(service.id, {
            data: {
              indebt: true,
              billingmonth,
              billingyear
            }
          })
        } catch (err) {
          processCodesWithErrors.push({
            code: service.code,
            serviceId: service.id,
            serviceType: serviceTypeName,
            error: 'Error actualizando servicio (mora/periodo)'
          })
          continue
        }

        // 5.3 Corte técnico SOLO para Internet en Fresno/Padua y modo MARK_DEBT_AND_CUT
        let mikrotikOk = true

        if (shouldApplyMikrotikCut && mode === 'MARK_DEBT_AND_CUT' && isInternetService) {
          if (!searchCity.mikrotiks || searchCity.mikrotiks.length === 0) {
            mikrotikOk = false
            summary.mikrotikErrors += 1
            processCodesWithErrors.push({
              code: service.code,
              serviceId: service.id,
              serviceType: serviceTypeName,
              error: 'No hay MikroTik configurado para esta ciudad'
            })
          } else {
            mikrotikOk = false
            try {
              for (let j = 0; j < searchCity.mikrotiks.length; j++) {
                const mikrotikHost = searchCity.mikrotiks[j].ip
                const response = await mkSetClientPlanInformation(mikrotikHost, {
                  newClientPlan,
                  dni: service.dni,
                  code: service.code,
                  kick
                })

                if (response && response.status === 'ok') {
                  summary.mikrotikApplied += 1
                  mikrotikOk = true
                  break
                }
              }

              if (!mikrotikOk) {
                summary.mikrotikErrors += 1
                processCodesWithErrors.push({
                  code: service.code,
                  serviceId: service.id,
                  serviceType: serviceTypeName,
                  error: 'MikroTik: no se pudo aplicar el corte técnico'
                })
                continue
              }
            } catch (err) {
              mikrotikOk = false
              summary.mikrotikErrors += 1
              processCodesWithErrors.push({
                code: service.code,
                serviceId: service.id,
                serviceType: serviceTypeName,
                error: 'MikroTik: error inesperado'
              })
              continue
            }
          }
        }

        if (mikrotikOk) {
          summary.processed += 1
          processCodesSuccess.push({
            code: service.code,
            serviceId: service.id,
            serviceType: serviceTypeName,
            success: true
          })
        }
      }

      await updateBillingPeriod({
        currentBillingPeriod,
        errors: processCodesWithErrors.length,
        errorList: processCodesWithErrors,
        successes: processCodesSuccess.length,
        summary,
        finished: false
      })
    }

    // 6) Finalizar billing period
    if (currentBillingPeriod) {
      await updateBillingPeriod({
        currentBillingPeriod,
        errors: processCodesWithErrors.length,
        errorList: processCodesWithErrors,
        successes: processCodesSuccess.length,
        summary,
        finished: true
      })
    }

    const preview = {
      clientes_a_marcar_en_mora: summary.toMarkInDebt,
      clientes_ya_en_mora: summary.alreadyInDebt,
      no_encontrados: summary.notFound
    }

    return {
      status: 'ok',
      mode,
      preview,
      summary,
      successes: processCodesSuccess,
      errors: processCodesWithErrors
    }
  }
}

async function updateBillingPeriod(payload) {
  const currentBillingPeriod = payload.currentBillingPeriod
  if (!currentBillingPeriod) return

  const summary = payload.summary || {}

  await strapi.service('api::billingperiod.billingperiod').update(currentBillingPeriod, {
    data: {
      finished: !!payload.finished,
      errors: payload.errors,
      errorList: JSON.stringify(payload.errorList || []),
      successes: payload.successes,

      // ✅ Campos extra para dashboard en tiempo real
      processed: summary.processed || 0,
      alreadyInDebt: summary.alreadyInDebt || 0,
      notFound: summary.notFound || 0,
      mikrotikApplied: summary.mikrotikApplied || 0,
      mikrotikErrors: summary.mikrotikErrors || 0,
      skippedNotInDebtForCutOnly: summary.skippedNotInDebtForCutOnly || 0
    }
  })
}