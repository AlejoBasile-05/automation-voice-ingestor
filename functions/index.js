const {onRequest} = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

exports.ingresarLead = onRequest(async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }
  try {
    const nombreCliente = req.body.nombre_cliente;
    const presupuesto = req.body.presupuesto;
    const interes = req.body.interes;
    const accionRequerida = req.body.accion_requerida;

    if (!presupuesto && !interes) {
      res.status(400).send({error: "Faltan datos mínimos del lead"});
      return;
    }

    const nuevoLead = {
      "nombre_cliente": nombreCliente || "Desconocido",
      "presupuesto": presupuesto || 0,
      "interes": interes || "No especificado",
      "accion_requerida": accionRequerida || "Revisar audio original",
      "fecha_creacion": admin.firestore.FieldValue.serverTimestamp(),
      "origen": "Telegram_Audio_Bot",
    };

    const docRef = await db.collection("leads").add(nuevoLead);
    logger.info(`Lead creado con ID: ${docRef.id}`);
    res.status(200).send({success: true, leadId: docRef.id});
  } catch (error) {
    logger.error("Error guardando el lead", error);
    res.status(500).send({error: "Error interno del servidor"});
  }
});
