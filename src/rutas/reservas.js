const express = require("express");
const { exigirSesion } = require("../middleware/autenticacion");
const {
  prepararAreaReservas,
  validarReserva,
} = require("../middleware/reservas");

function crearRouterReservas(controlador) {
  const router = express.Router();

  router.use(prepararAreaReservas);

  router.get("/", controlador.listar);
  router.get("/nueva", exigirSesion, controlador.mostrarFormulario);
  router.get("/:id/editar", exigirSesion, controlador.mostrarEdicion);
  router.post("/:id/editar", exigirSesion, controlador.guardarEdicion);
  router.get("/:id/estado", exigirSesion, controlador.mostrarCambioParcial);
  router.post("/:id/estado", exigirSesion, controlador.guardarCambioParcial);
  router.get("/:id/eliminar", exigirSesion, controlador.mostrarEliminacion);
  router.post("/:id/eliminar", exigirSesion, controlador.eliminarWeb);
  router.get("/:id", controlador.mostrarDetalle);
  router.post("/", exigirSesion, validarReserva, controlador.crear);

  return router;
}

module.exports = { crearRouterReservas };
