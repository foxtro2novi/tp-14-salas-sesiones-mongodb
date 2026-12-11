const salasPermitidas = ["Sala Norte", "Sala Sur", "Sala Multimedia"];
const turnosPermitidos = ["Mañana", "Tarde", "Noche"];
const estadosPermitidos = ["pendiente", "confirmada"];

// Middleware para PUT (reemplazo completo de la ficha)
function validarReemplazoReserva(req, res, next) {
  const datos = req.body;

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return res.status(400).json({ error: "Enviá un objeto JSON." });
  }

  const permitidos = [
    "estudiante",
    "email",
    "sala",
    "fecha",
    "turno",
    "personas",
    "estado",
  ];

  // Rechazar campos desconocidos o _id
  for (const campo of Object.keys(datos)) {
    if (!permitidos.includes(campo)) {
      return res
        .status(400)
        .json({ error: `El campo ${campo} no se puede modificar.` });
    }
  }

  // PUT exige los 7 campos obligatorios
  for (const campo of permitidos) {
    if (datos[campo] === undefined) {
      return res
        .status(400)
        .json({ error: `Falta el campo obligatorio: ${campo}.` });
    }
  }

  // Validaciones de tipo y formato
  if (typeof datos.estudiante !== "string" || !datos.estudiante.trim()) {
    return res.status(400).json({ error: "El estudiante es obligatorio." });
  }

  if (
    typeof datos.email !== "string" ||
    !datos.email.trim() ||
    !datos.email.includes("@")
  ) {
    return res.status(400).json({ error: "Email inválido." });
  }

  if (!salasPermitidas.includes(datos.sala)) {
    return res.status(400).json({ error: "Sala no permitida." });
  }

  if (typeof datos.fecha !== "string" || !datos.fecha.trim()) {
    return res.status(400).json({ error: "La fecha es obligatoria." });
  }

  if (!turnosPermitidos.includes(datos.turno)) {
    return res.status(400).json({ error: "Turno no permitido." });
  }

  let personas = datos.personas;
  if (typeof personas === "string" && personas.trim() !== "") {
    personas = Number(personas);
  }
  if (
    typeof personas !== "number" ||
    !Number.isInteger(personas) ||
    personas < 1 ||
    personas > 6
  ) {
    return res
      .status(400)
      .json({ error: "Personas debe ser un entero entre 1 y 6." });
  }

  if (!estadosPermitidos.includes(datos.estado)) {
    return res
      .status(400)
      .json({ error: "Estado debe ser pendiente o confirmada." });
  }

  req.cambiosValidos = {
    estudiante: datos.estudiante.trim(),
    email: datos.email.trim(),
    sala: datos.sala,
    fecha: datos.fecha.trim(),
    turno: datos.turno,
    personas,
    estado: datos.estado,
  };

  next();
}

// Middleware para PATCH (cambios parciales: solo personas o estado)
function validarActualizacionReserva(req, res, next) {
  const datos = req.body;

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return res.status(400).json({ error: "Enviá un objeto JSON." });
  }

  // Solo se permiten estos dos campos en PATCH
  for (const campo of Object.keys(datos)) {
    if (campo !== "personas" && campo !== "estado") {
      return res
        .status(400)
        .json({ error: "Solo se puede cambiar personas o estado." });
    }
  }

  // Al menos uno debe venir
  if (datos.personas === undefined && datos.estado === undefined) {
    return res.status(400).json({ error: "Enviá al menos personas o estado." });
  }

  const cambios = {};

  if (datos.personas !== undefined) {
    let personas = datos.personas;
    if (typeof personas === "string" && personas.trim() !== "") {
      personas = Number(personas);
    }
    if (
      typeof personas !== "number" ||
      !Number.isInteger(personas) ||
      personas < 1 ||
      personas > 6
    ) {
      return res
        .status(400)
        .json({ error: "Personas debe ser un entero entre 1 y 6." });
    }
    cambios.personas = personas;
  }

  if (datos.estado !== undefined) {
    if (!estadosPermitidos.includes(datos.estado)) {
      return res
        .status(400)
        .json({ error: "Estado debe ser pendiente o confirmada." });
    }
    cambios.estado = datos.estado;
  }

  req.cambiosValidos = cambios;
  next();
}

module.exports = {
  validarReemplazoReserva,
  validarActualizacionReserva,
};
