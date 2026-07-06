/* eslint-disable no-undef */
const APIARNOP = require("./mkConnection").APIARNOP;

/**
 * safeWrite: evita que node-routeros reviente cuando RouterOS responde "!empty"
 * u "unknown reply", devolviendo [] como resultado normal.
 */
async function safeWrite(conn, cmd, args = []) {
  try {
    const res = await conn.write(cmd, args);
    return Array.isArray(res) ? res : [];
  } catch (err) {
    const msg = String(err?.message || err || "");

    // RouterOS API: query sin resultados => "!empty"
    // node-routeros a veces lo arroja como "UNKNOWNREPLY" o "unknown reply"
    if (msg.includes("!empty") || msg.includes("UNKNOWNREPLY") || msg.toLowerCase().includes("unknown reply")) {
      return [];
    }

    // Errores reales: conexión/auth/timeout/etc.
    throw err;
  }
}

module.exports.mkSetClientPlanInformation = async function (
  mikrotikHost,
  input
) {
  const conn = await APIARNOP(mikrotikHost);
  try {
    await conn.connect();
    if (input.model === 1) {
      // eslint-disable-next-line no-unused-vars
      var com1 = await conn.write("/ppp/secret/getall", [
        "=.proplist=.id",
        "?=name=" + input.code,
      ]);
      var removeActive = await conn.write("/ppp/active/getall", [
        "=.proplist=.id",
        "?=name=" + input.code,
      ]);
    } else {
      // eslint-disable-next-line no-redeclare
      var com1 = await conn.write("/ppp/secret/getall", [
        "=.proplist=.id",
        "?=name=" + input.dni,
      ]);
      // eslint-disable-next-line no-redeclare
      var removeActive = await conn.write("/ppp/active/getall", [
        "=.proplist=.id",
        "?=name=" + input.dni,
      ]);
    }
    if (com1.length > 0) {
      await conn.write("/ppp/secret/set", [
        "=.id=" + com1[0][".id"],
        "=profile=" + input.newClientPlan,
      ]);
      if (input.removeActive) {
        if (removeActive.length > 0) {
          // eslint-disable-next-line no-redeclare
          var removeActive = await conn.write("/ppp/active/remove", [
            "=.proplist=.id",
            "=.id=" + removeActive[0][".id"],
          ]);
        }
      }
      conn.close();
      return true;
    } else {
      conn.close();
      return false;
    }
  } catch (error) {
    console.log(error);
    try { conn.close(); } catch (e) {}
  }
};

module.exports.mkGetMikrotikInfo = async function (mikrotikHost) {
  const conn = await APIARNOP(mikrotikHost);
  await conn.connect();
  try {
    var com1 = await conn.write("/system/identity/print").catch((error) => {
      conn.close();
      return error;
    });
    var com2 = await conn.write("/system/resource/print");
    conn.close();
    const res = { ...com1[0], ...com2[0] };
    const send = {};
    send.name = res.name;
    send.uptime = res.uptime;
    send.cpu = res["cpu-load"];
    send.memory = res["free-memory"];
    send.version = res.version;
    send.buildtime = res["build-time"];
    send.factorysoftware = res["factory-software"];
    send.totalmemory = res["total-memory"];
    send.cpucount = res["cpu-count"];
    send.cpufrequency = res["cpu-frequency"];
    send.freehddspace = res["free-hdd-space"];
    send.totalhddspace = res["total-hdd-space"];
    send.architecturename = res["architecture-name"];
    send.boardname = res["board-name"];
    send.platform = res.platform;
    return send;
  } catch (error) {
    try { conn.close(); } catch (e) {}
    return error;
  }
};

module.exports.mkClientStatus = async function (mikrotikHost, code, dni, model) {
  const client = {
    exists: false,
    online: false,
    mikrotik: null,
    address: null,
    uptime: null,
    lastCallerId: null,
    mac_address: null,
    offlineTime: '1970-01-01 00:00:00',
    disconnectReason: null,
    download: null,
    upload: null,
    service: null
  };

  const conn = await APIARNOP(mikrotikHost);

  try {
    await conn.connect();

    // identity
    const identity = await safeWrite(conn, "/system/identity/print");
    if (identity.length > 0) client.mikrotik = identity[0].name;

    const username = (model === 1) ? code : dni;

    const getSecret = await safeWrite(conn, "/ppp/secret/print", ["?=name=" + username]);
    const getActiveConnection = await safeWrite(conn, "/ppp/active/print", ["?=name=" + username]);

    // Estas dos queries pueden venir vacías aunque el usuario esté online (según RouterOS/Wispro).
    // Por eso NO se usan para determinar online; solo para enriquecer tráfico/service si existen.
    const getInterfaceConnection = await safeWrite(conn, "/interface/print", ["?=name=<pppoe-" + username + ">"]);
    const getInterfacePppoeConnection = await safeWrite(
      conn,
      "/interface/pppoe-server/print",
      ["?=name=<pppoe-" + username + ">"]
    );

    client.exists = getSecret.length > 0;

    // ✅ ONLINE real: aparece en /ppp/active
    client.online = (getActiveConnection.length > 0);

    if (client.exists) {
      if (client.online) {
        // ✅ CLAVE para Wispro: address siempre desde /ppp/active
        client.address = getActiveConnection?.[0]?.["address"] ?? null;
        client.mac_address = getActiveConnection?.[0]?.["caller-id"] ?? null;
        client.uptime = getActiveConnection?.[0]?.["uptime"] ?? null;

        // tráfico solo si existe la interfaz (si viene vacío, no rompe)
        client.download = getInterfaceConnection?.[0]?.["tx-byte"] ?? null;
        client.upload = getInterfaceConnection?.[0]?.["rx-byte"] ?? null;

        client.service = getInterfacePppoeConnection?.[0]?.["service"] ?? null;
      } else {
        // Existe pero está fuera de línea
        client.offlineTime = getSecret?.[0]?.["last-logged-out"] ?? '1970-01-01 00:00:00';
        client.disconnectReason = getSecret?.[0]?.["last-disconnect-reason"] ?? null;
        client.lastCallerId = getSecret?.[0]?.["last-caller-id"] ?? null;
      }
    }

    conn.close();
    return client;
  } catch (error) {
    try { conn.close(); } catch (e) {}
    return { ...client, exists: null, online: null, error: true };
  }
};

module.exports.mkActiveClientCount = async function (cityIpArray) {
  if (cityIpArray.length > 1) {
    const cityActiveClients = [];
    for (let i = 0; i < cityIpArray.length; i++) {
      const conn = await APIARNOP(mikrotikHost); // (dejo tu lógica tal cual; ojo: mikrotikHost no está definido aquí)
      await conn.connect();
      const result = await conn.write("/ppp/active/getall", [
        "=.proplist=name",
      ]);
      conn.close();
      cityActiveClients.push(result);
    }
    return cityActiveClients[0].concat(cityActiveClients[1]);
  } else {
    const conn = new APIARNOP({
      host: cityIpArray[0],
      user: "API_ARNOP",
      password: strapi.config.get("server.admin.mikrotik.secret", "null"),
      port: 8087,
    });
    console.time("mkfind");
    await conn.connect();
    console.timeEnd("mkfind");
    const result2 = await conn.write("/ppp/active/print", ["=.proplist=name"]);
    conn.close();
    return result2;
  }
};

module.exports.mkGetSecrets = async function (mikrotikHost) {
  try {
    const conn = await APIARNOP(mikrotikHost);
    await conn.connect();
    // eslint-disable-next-line no-unused-vars
    var com1 = await conn.write("/ppp/secret/getall", [
      "=.proplist=last-caller-id,name",
    ]);
    conn.close();
    return com1;
  } catch (error) {
    try { conn.close(); } catch (e) {}
    return error;
  }
};

module.exports.mkGetComment = async function (mikrotikHost, dni, code, model) {
  try {
    const conn = await APIARNOP(mikrotikHost);
    await conn.connect();
    if (model === 1) {
      // eslint-disable-next-line no-unused-vars
      var com1 = await conn.write("/ppp/secret/print", [
        "=.proplist=comment",
        "?=name=" + code,
      ]);
    } else {
      // eslint-disable-next-line no-redeclare
      var com1 = await conn.write("/ppp/secret/print", [
        "=.proplist=comment",
        "?=name=" + dni,
      ]);
    }
    conn.close();
    return com1[0];
  } catch (error) {
    try { conn.close(); } catch (e) {}
    return error;
  }
};

module.exports.mkSetComment = async function (
  mikrotikHost,
  dni,
  code,
  model,
  comment
) {
  const conn = await APIARNOP(mikrotikHost);
  await conn.connect();
  if (
    comment !== "" &&
    comment != "0" &&
    comment != null &&
    comment != "null"
  ) {
    if (model === 1) {
      // eslint-disable-next-line no-unused-vars
      try {
        var com1 = await conn
          .write("/ppp/secret/set", ["=.id=" + code, "=comment=" + comment])
          .then(() => {
            return true;
          })
          .catch((err) => {
            console.log(err);
            conn.close();
            return false;
          });
      } catch (error) {
        try { conn.close(); } catch (e) {}
        return error;
      }
    } else {
      try {
        // eslint-disable-next-line no-redeclare
        var com1 = await conn
          .write("/ppp/secret/set", ["=.id=" + dni, "=comment=" + comment])
          .then(() => {
            return true;
          })
          .catch((err) => {
            console.log(err);
            conn.close();
            return false;
          });
      } catch (error) {
        try { conn.close(); } catch (e) {}
        return error;
      }
    }
  } else {
    conn.close();
    return true;
  }
  conn.close();
  if (com1.length > 0) {
    return true;
  } else {
    return true;
  }
};

module.exports.mkDxClient = async function (input) {
  const conn = await APIARNOP(mikrotikHost); // (dejo tu lógica tal cual; ojo: mikrotikHost no está definido aquí)
  try {
    await conn.connect();
    if (input.model === 1) {
      // eslint-disable-next-line no-unused-vars
      var com1 = await conn.write("/ppp/secret/getall", [
        "=.proplist=.id",
        "?=name=" + input.code,
      ]);
      if (input.kick === 2) {
        var removeActive = await conn.write("/ppp/active/getall", [
          "=.proplist=.id",
          "?=name=" + input.code,
        ]);
      }
    } else {
      // eslint-disable-next-line no-redeclare
      var com1 = await conn.write("/ppp/secret/getall", [
        "=.proplist=.id",
        "?=name=" + input.dni,
      ]);
      if (input.kick === 2) {
        // eslint-disable-next-line no-redeclare
        var removeActive = await conn.write("/ppp/active/getall", [
          "=.proplist=.id",
          "?=name=" + input.dni,
        ]);
      }
    }
    if (com1.length > 0) {
      await conn.write("/ppp/secret/set", [
        "=.id=" + com1[0][".id"],
        "=profile=" + input.planDxMk,
      ]);
      if (input.kick === 2) {
        if (removeActive.length > 0) {
          // eslint-disable-next-line no-redeclare
          var removeActive = await conn.write("/ppp/active/remove", [
            "=.proplist=.id",
            "=.id=" + removeActive[0][".id"],
          ]);
        }
      }
      conn.close();
      return true;
    } else {
      conn.close();
      return false;
    }
  } catch (error) {
    console.log(error);
    try { conn.close(); } catch (e) {}
  }
};

//---------------- verificacion en mora wispro mariquita-----------------
module.exports.mkWisproContractStatus = async function (mikrotikHost, clientIp) {
  const conn = await APIARNOP(mikrotikHost);

  const result = {
    ip: clientIp || null,
    status: "SIN_IP", // ACTIVO | CORTADO | NO_ENCONTRADO | SIN_IP | ERROR
    lists: [],
    plan: null,
  };

  if (!clientIp) return result;

  try {
    await conn.connect();

    const rows = await safeWrite(conn, "/ip/firewall/address-list/print", [
      "=.proplist=list,address",
      "?=address=" + clientIp,
    ]);

    const lists = (rows || []).map(r => r.list).filter(Boolean);
    result.lists = lists;

    const enabled = lists.includes("contracts_enabled");
    const cut = lists.includes("contracts_disabled"); // ✅ mora Mariquita

    // plan: lo que no sea enabled/disabled
    const planCandidates = lists.filter(l => !["contracts_enabled", "contracts_disabled"].includes(l));
    result.plan = planCandidates.length ? planCandidates[0] : null;

    if (cut) result.status = "CORTADO";
    else if (enabled) result.status = "ACTIVO";
    else result.status = "NO_ENCONTRADO";

    return result;
  } catch (e) {
    result.status = "ERROR";
    return result;
  } finally {
    try { conn.close(); } catch (_) {}
  }
};

module.exports.createComment = async function (client) {
  const newComment = `${client.code} ${client.technology.name} ${client.neighborhood.name} ${client.address} ${client.name} ${client.dni} ${client.phone} ${client.plan.name} ${client.mac_address} NAP-ONU: ${client.nap_onu_address} POTENCIA: ${client.opticalPower} ${client.wifi_ssid} ${client.wifi_password}`;
  return newComment;
};