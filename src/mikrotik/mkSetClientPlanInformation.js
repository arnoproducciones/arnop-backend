const APIARNOP = require("./mkConnection").APIARNOP;

module.exports.mkSetClientPlanInformation = async function (mikrotikHost, input) {
  const conn = await APIARNOP(mikrotikHost);

  try {
    const shouldKick = !!(input.kick || input.removeActive);

    let findSecret = [];
    let activeSessions = [];

    await conn.connect();

    // Buscar el secret PPP por nombre de usuario
    findSecret = await conn.write("/ppp/secret/getall", [
      "=.proplist=.id,name,profile",
      "?=name=" + input.code,
    ]);

    // Buscar sesiones activas PPP del cliente
    activeSessions = await conn.write("/ppp/active/getall", [
      "=.proplist=.id,name",
      "?=name=" + input.code,
    ]);

    if (findSecret.length === 0) {
      conn.close();
      return {
        status: "error",
        message: "No se encontró el cliente en /ppp/secret",
      };
    }

    // Actualizar perfil
    await conn.write("/ppp/secret/set", [
      "=.id=" + findSecret[0][".id"],
      "=profile=" + input.newClientPlan,
    ]);

    // Patear sesión activa si aplica
    if (shouldKick && activeSessions.length > 0) {
      for (let i = 0; i < activeSessions.length; i++) {
        await conn.write("/ppp/active/remove", [
          "=.id=" + activeSessions[i][".id"],
        ]);
      }
    }

    conn.close();

    return {
      status: "ok",
      message: shouldKick
        ? "Se actualizó el plan y se eliminó la sesión activa"
        : "Se actualizó el plan correctamente",
    };
  } catch (error) {
    try {
      conn.close();
    } catch (e) {}

    console.log("mkSetClientPlanInformation error:", error);

    return {
      status: "error",
      message: error?.message || "Error inesperado al actualizar el plan",
    };
  }
};