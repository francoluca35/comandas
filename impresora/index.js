const express = require("express");
const cors = require("cors");
const net = require("net");

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
	console.log(`${req.method} ${req.path}`);
	next();
});

function esPedidoMostrador(body) {
	if (!body) return false;
	if (body.origen === "pedido" || body.modo === "retiro") return true;
	return typeof body.mesa === "string" && /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(body.mesa);
}

const IP_COCINA = "192.168.0.250";
const IP_PARRILLA = "192.168.0.250";
const PUERTO = 9100;

// Función para enviar a impresora
function imprimirTicket(ip, contenido) {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    let terminado = false;

    const finalizarConError = (error) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(conexionTimeout);
      socket.destroy();
      reject(`Error al imprimir en ${ip}: ${error.message || error}`);
    };

    const conexionTimeout = setTimeout(() => {
      finalizarConError(new Error("Timeout al conectar o enviar a la impresora"));
    }, 10000);

    socket.once("error", finalizarConError);
    socket.once("timeout", () => finalizarConError(new Error("Timeout de socket")));

    socket.setTimeout(10000);

    socket.connect(PUERTO, ip, () => {
      socket.write(contenido, "binary", (error) => {
        if (error) {
          finalizarConError(error);
          return;
        }

        if (terminado) return;
        terminado = true;
        clearTimeout(conexionTimeout);
        socket.end();
        resolve(`Ticket enviado a ${ip}`);
      });
    });
  });
}

function agruparProductos(productos) {
  const lista = Array.isArray(productos) ? productos : [];
  return lista.reduce((acc, p) => {
    const nombre = String(p?.nombre || "ITEM").toUpperCase();
    if (!acc[nombre]) {
      acc[nombre] = { ...p, cantidad: p.cantidad || 1 };
    } else {
      acc[nombre].cantidad += p.cantidad || 1;
    }
    return acc;
  }, {});
}

function textoAdicionales(adicionales) {
  if (!adicionales) return "";
  if (Array.isArray(adicionales)) return adicionales.filter(Boolean).join(", ");
  return String(adicionales).trim();
}

function calcularTotalProductos(productos, totalRecibido) {
  if (totalRecibido != null && Number(totalRecibido) > 0) {
    return Number(totalRecibido);
  }
  const lista = Array.isArray(productos) ? productos : [];
  return lista.reduce(
    (acc, p) => acc + Number(p?.precio || 0) * (p?.cantidad || 1),
    0
  );
}

function formatearPrecio(valor) {
  return `$${Number(valor || 0).toFixed(2)}`;
}

function generarLineasProductos(productos, incluirPrecios) {
  const doble = "\x1D\x21\x11";
  const tercero = "\x1D\x21\x01";
  const normal = "\x1D\x21\x00";
  const negrita = "\x1B\x45\x01";
  const productosAgrupados = agruparProductos(productos);
  let lineas = normal + "cant   producto\n";

  for (const nombre in productosAgrupados) {
    const item = productosAgrupados[nombre];
    const precioLinea = incluirPrecios
      ? ` ${formatearPrecio(item.precio)}`
      : "";
    lineas += doble + `${item.cantidad} ${nombre}${precioLinea}\n`;
    const observacionItem = String(item.observacion || "").trim();
    if (observacionItem) {
      lineas += negrita + tercero + `(${observacionItem})\n`;
    }
    const extras = textoAdicionales(item.adicionales);
    if (extras) {
      lineas += normal + ` + ${extras}\n`;
    }
  }

  return lineas;
}

function generarTicketCocina({
  mesa,
  productos,
  orden,
  hora,
  fecha,
  metodoPago,
  incluirTotal = true,
}) {
  const doble = "\x1D\x21\x11";
  const tercero = "\x1D\x21\x01";
  const normal = "\x1D\x21\x00";
  const cortar = "\x1D\x56\x00";
  const negrita = "\x1B\x45\x01";

  const titulo = productos.every((p) => p.categoria?.toLowerCase() === "brasas")
    ? "HORNO"
    : "COCINA";

  let ticket = "";
  ticket += doble + ` ${titulo}\n`;
  ticket += "======================\n";
  ticket += `MESA: ${mesa}\n`;
  ticket += normal;
  ticket += ` ORDEN: ${orden}\nHORA: ${hora}\nFECHA: ${fecha}\n`;
  ticket += doble + "======================\n";

  const productosAgrupados = agruparProductos(productos);

  for (const nombre in productosAgrupados) {
    const item = productosAgrupados[nombre];
    ticket += normal + "cant   producto";
    ticket += "\n";
    ticket += doble + `${item.cantidad} ${nombre}\n`;
    if (item.observacion && item.observacion.trim() !== "") {
      ticket += negrita + tercero + `(${item.observacion.trim()})\n`;
    }
    if (item.adicionales && item.adicionales.length > 0) {
      ticket += normal + ` + ${item.adicionales.join(", ")}\n`;
    }
  }

  if (incluirTotal) {
    const total = productos.reduce(
      (acc, p) => acc + (p.precio * (p.cantidad || 1)),
      0
    );
    ticket += "\n";
    ticket += doble + "======================\n";
    ticket += normal + `TOTAL: $${total.toFixed(2)}\n`;
    ticket += `Método: ${metodoPago}\n`;
    ticket += "======================\n";
  }

  ticket += "\n\n";
  ticket += "  ==========================\n";
  ticket += "\n\n\n" + cortar;
  return ticket;
}

function generarTicketPedidoRestaurante({
  mesa,
  productos,
  orden,
  hora,
  fecha,
  metodoPago,
  total,
  incluirPrecios = true,
}) {
  const doble = "\x1D\x21\x11";
  const normal = "\x1D\x21\x00";
  const cortar = "\x1D\x56\x00";

  let ticket = "";
  ticket += doble + ` RESTAURANTE\n`;
  ticket += "======================\n";
  ticket += `Cliente: ${mesa}\n`;
  ticket += normal;
  ticket += ` ORDEN: ${orden}\nHORA: ${hora}\nFECHA: ${fecha}\n`;
  ticket += doble + "======================\n";
  ticket += generarLineasProductos(productos, incluirPrecios);
  ticket += "\n";
  ticket += doble + "======================\n";
  ticket += normal + `Método: ${metodoPago || "-"}\n`;
  if (incluirPrecios) {
    ticket += `TOTAL: ${formatearPrecio(calcularTotalProductos(productos, total))}\n`;
  }
  ticket += "======================\n";
  ticket += "\n\n";
  ticket += "  ==========================\n";
  ticket += "\n\n\n" + cortar;
  return ticket;
}

// 🧾 Generador de ticket delivery o mostrador
function generarTicketDelivery({
  nombre,
  direccion,
  productos,
  total,
  modo,
  observacion,
  metodoPago,
  incluirPrecios = true,
}) {
  const doble = "\x1D\x21\x11";
  const normal = "\x1D\x21\x00";
  const cortar = "\x1D\x56\x00";

  const ahora = new Date();
  const hora = ahora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const fecha = ahora.toLocaleDateString("es-AR");
  const orden = Math.floor(Math.random() * 1000000000000);
  const encabezado = modo === "retiro" ? "PARA LLEVAR" : "DELIVERY";

  let ticket = "";
  ticket += doble + `     ${encabezado}\n`;
  ticket += "======================\n";
  ticket += doble;
  ticket += `Cliente: ${nombre}\n`;
  if (direccion) ticket += `Direccion: ${direccion}\n`;
  ticket += normal;
  ticket += `ORDEN: ${orden}\n`;
  ticket += `HORA: ${hora}\n`;
  ticket += `FECHA: ${fecha}\n`;
  ticket += doble + "======================\n";
  ticket += generarLineasProductos(productos, incluirPrecios);

  const observacionGeneral = String(observacion || "").trim();
  if (observacionGeneral) {
    ticket += "\n";
    ticket += doble + "OBSERVACION:\n";
    ticket += normal + `${observacionGeneral}\n`;
  }

  ticket += "\n";
  ticket += doble + "======================\n";
  ticket += normal + `Método: ${metodoPago || "-"}\n`;
  if (incluirPrecios) {
    ticket += `TOTAL: ${formatearPrecio(calcularTotalProductos(productos, total))}\n`;
  }
  ticket += doble + "======================\n";
  ticket += normal;
  ticket += "\n\n\n";
  ticket += "==========================\n";
  ticket += cortar;

  return ticket;
}

async function imprimirParPedido(ip, ticketConPrecio, ticketSinPrecio) {
  const destino = ip || IP_COCINA;
  const settled = await Promise.allSettled([
    imprimirTicket(destino, ticketConPrecio),
    imprimirTicket(destino, ticketSinPrecio),
  ]);
  return settled.map((r) =>
    r.status === "fulfilled" ? r.value : String(r.reason)
  );
}

// 🧾 Generador de ticket de pago
function generarTicketPago({ mesa, productos, total, metodoPago, nombreCliente, propina, descuento }) {
  const doble = "\x1D\x21\x11";
  const normal = "\x1D\x21\x00";
  const cortar = "\x1D\x56\x00";
  const tercero = "\x1D\x21\x01";
  const negrita = "\x1B\x45\x01";

  const ahora = new Date();
  const hora = ahora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const fecha = ahora.toLocaleDateString("es-AR");
  const orden = Math.floor(Math.random() * 1000000000000);

  let ticket = "";

  ticket += doble + `    PERUMAR CHILAVERT\n`;
ticket += doble + `\n`;  
ticket += "======================\n";
  ticket += normal;
  ticket += `MESA: ${mesa}\n`;
  ticket += `Cliente: ${nombreCliente || "Cliente"}\n`;
  ticket += `ORDEN: ${orden}\n`;
  ticket += `HORA: ${hora}\n`;
  ticket += `FECHA: ${fecha}\n`;
  ticket += doble + "======================\n";

  // Agrupar productos
  const productosAgrupados = productos.reduce((acc, p) => {
    const nombre = p.nombre.toUpperCase();
    if (!acc[nombre]) {
      acc[nombre] = { ...p, cantidad: p.cantidad || 1 };
    } else {
      acc[nombre].cantidad += p.cantidad || 1;
    }
    return acc;
  }, {});

  ticket += normal + "cant   producto\n";
  for (const nombre in productosAgrupados) {
    const item = productosAgrupados[nombre];
    const precioUnitario = item.precio || 0;
    ticket += tercero + `${item.cantidad} ${nombre} $${precioUnitario.toFixed(2)}\n`;
    // Observación (si hay)
    if (item.observacion && item.observacion.trim() !== "") {
      ticket += negrita + tercero + `(${item.observacion.trim()})\n`;
    }
    // Adicionales (si hay)
    if (item.adicionales && item.adicionales.length > 0) {
      ticket += normal + `   + ${item.adicionales.join(", ")}\n`;
    }
  }

  ticket += "\n";
  ticket += doble + "======================\n";
  
  // Calcular subtotal
  const subtotal = productos.reduce((acc, p) => acc + (p.precio * p.cantidad), 0);
  
  ticket += normal + `Subtotal: $${subtotal.toFixed(2)}\n`;
  
  // Descuento (si hay)
  if (descuento && descuento > 0) {
    ticket += `Descuento: -$${descuento.toFixed(2)}\n`;
  }
  
  // Propina (si hay)
  if (propina && propina > 0) {
    ticket += `Propina: $${propina.toFixed(2)}\n`;
  }
  
  ticket += doble + `TOTAL: $${total.toFixed(2)}\n`;
  ticket += `Método: ${metodoPago}\n`;
  ticket += "======================\n";
  ticket += normal;
  ticket += "\n\n";
  ticket += "   GRACIAS POR SU VISITA!\n";
ticket += "   Chilavert 1836\n";

ticket += "   Telefono: 11 58402048";
ticket += "   Telefono: 11 22353820";
ticket += "\n\n";
ticket += "\n\n";
  ticket += "==========================\n";
ticket += "==========================\n";
ticket += "==========================\n";
  ticket += cortar;

  return ticket;
}

// 🧾 Generador de ticket final para delivery/para llevar
function generarTicketFinalDelivery({ nombre, direccion, productos, total, modo, observacion, metodoPago }) {
  const doble = "\x1D\x21\x11";
  const normal = "\x1D\x21\x00";
  const cortar = "\x1D\x56\x00";
  const tercero = "\x1D\x21\x01";
  const negrita = "\x1B\x45\x01";

  const ahora = new Date();
  const hora = ahora.toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const fecha = ahora.toLocaleDateString("es-AR");
  const orden = Math.floor(Math.random() * 1000000000000);
  const encabezado = modo === "retiro" ? "PARA LLEVAR" : "DELIVERY";

  let ticket = "";
  ticket += doble + `    PERUMAR CHILAVERT\n`;
  ticket += doble + `\n`;
  ticket += "======================\n";
  ticket += doble + `     ${encabezado}\n`;
  ticket += "======================\n";
  ticket += normal;
  ticket += `Cliente: ${nombre}\n`;
  if (direccion) ticket += `Direccion: ${direccion}\n`;
  ticket += `ORDEN: ${orden}\n`;
  ticket += `HORA: ${hora}\n`;
  ticket += `FECHA: ${fecha}\n`;
  ticket += doble + "======================\n";

  // Agrupar productos
  const productosAgrupados = productos.reduce((acc, p) => {
    const nombre = p.nombre.toUpperCase();
    if (!acc[nombre]) {
      acc[nombre] = { ...p, cantidad: p.cantidad || 1 };
    } else {
      acc[nombre].cantidad += p.cantidad || 1;
    }
    return acc;
  }, {});

  ticket += normal + "cant   producto\n";
  for (const nombre in productosAgrupados) {
    const item = productosAgrupados[nombre];
    ticket += doble + `${item.cantidad} ${nombre}\n`;
    // Observación (si hay)
    if (item.observacion && item.observacion.trim() !== "") {
      ticket += negrita + tercero + `(${item.observacion.trim()})\n`;
    }
    // Adicionales (si hay)
    if (item.adicionales && item.adicionales.length > 0) {
      ticket += normal + `   + ${item.adicionales.join(", ")}\n`;
    }
  }  
  
  // Observación general del pedido
  if (observacion && observacion.trim() !== "") {
    ticket += "\n";
    ticket += doble + "OBSERVACIÓN GENERAL:\n";
    ticket += normal + `${observacion.trim()}\n`;
  }
  
  ticket += "\n";
  ticket += doble + "======================\n";
  ticket += normal + `TOTAL: ${formatearPrecio(total)}\n`;
  ticket += `Método: ${metodoPago}\n`;
  ticket += doble + "======================\n";
  ticket += normal;
  ticket += "\n\n";
  ticket += "   GRACIAS POR SU VISITA!\n";
  ticket += "   Chilavert 1836\n";
  
  ticket += "   Telefono: 11 58402048\n";
  ticket += "   Telefono: 11 22353820\n";
  ticket += "\n";
  ticket += "==========================\n";
  ticket += "==========================\n";
  ticket += "==========================\n";
  ticket += cortar;

  return ticket;
}

app.post("/print", async (req, res) => {
  if (esPedidoMostrador(req.body)) {
    req.body = {
      ...req.body,
      nombre: req.body.nombre || req.body.mesa,
      modo: req.body.modo || "retiro",
    };
    return imprimirPedidoDelivery(req, res);
  }

  try {
    const { mesa, productos, orden, hora, fecha, metodoPago } = req.body;

    const productosBrasas = productos.filter(
      (p) => p.categoria?.toLowerCase() === "brasas"
    );
    const productosNoBrasas = productos.filter(
      (p) => p.categoria?.toLowerCase() !== "brasas"
    );

    const tareas = [];

    if (productosBrasas.length > 0) {
      const contenidoParrilla = generarTicketCocina({
        mesa,
        productos: productosBrasas,
        orden,
        hora,
        fecha,
        metodoPago,
        incluirTotal: false,
      });
      tareas.push(imprimirTicket(IP_PARRILLA, contenidoParrilla));

      if (productosNoBrasas.length > 0) {
        const contenidoNoBrasas = generarTicketCocina({
          mesa,
          productos: productosNoBrasas,
          orden,
          hora,
          fecha,
          metodoPago,
          incluirTotal: false,
        });
        tareas.push(imprimirTicket(IP_COCINA, contenidoNoBrasas));
      }

      const contenidoCompleto = generarTicketCocina({
        mesa,
        productos,
        orden,
        hora,
        fecha,
        metodoPago,
        incluirTotal: true,
      });
      tareas.push(imprimirTicket(IP_COCINA, contenidoCompleto));
    } else {
      const contenido = generarTicketCocina({
        mesa,
        productos,
        orden,
        hora,
        fecha,
        metodoPago,
      });
      tareas.push(imprimirTicket(IP_COCINA, contenido));
      tareas.push(imprimirTicket(IP_COCINA, contenido));
    }

    const resultados = await Promise.allSettled(tareas);

    res.json({
      success: true,
      results: resultados.map((r) =>
        r.status === "fulfilled" ? r.value : r.reason
      ),
    });
  } catch (err) {
    console.error("❌ Error en print:", err);
    res.status(500).json({ error: "Error al imprimir", message: err.message });
  }
});

async function imprimirPedidoDelivery(req, res) {
  try {
    const {
      nombre,
      direccion,
      productos,
      total,
      modo,
      observacion,
      metodoPago,
      hora,
      fecha,
      orden,
    } = req.body;

    let ticketConPrecio;
    let ticketSinPrecio;

    if (modo === "retiro") {
      const datosTicket = {
        mesa: nombre,
        productos,
        orden,
        hora,
        fecha,
        metodoPago,
        total,
      };
      ticketConPrecio = generarTicketPedidoRestaurante({
        ...datosTicket,
        incluirPrecios: true,
      });
      ticketSinPrecio = generarTicketPedidoRestaurante({
        ...datosTicket,
        incluirPrecios: false,
      });
    } else {
      const datosTicket = {
        nombre,
        direccion,
        productos,
        total,
        modo,
        observacion,
        metodoPago,
      };
      ticketConPrecio = generarTicketDelivery({
        ...datosTicket,
        incluirPrecios: true,
      });
      ticketSinPrecio = generarTicketDelivery({
        ...datosTicket,
        incluirPrecios: false,
      });
    }

    const resultados = await imprimirParPedido(
      req.body?.ip || IP_COCINA,
      ticketConPrecio,
      ticketSinPrecio
    );

    res.json({ success: true, results: resultados });
  } catch (err) {
    console.error("❌ Error en print-delivery:", err);
    res.status(500).json({
      error: "Error en impresión",
      message: err?.message || String(err),
    });
  }
}

app.post("/print-delivery", imprimirPedidoDelivery);
app.post("/printdelivery", imprimirPedidoDelivery);


// 🧾 Ruta para imprimir ticket final de delivery/para llevar
app.post("/print-final-delivery", async (req, res) => {
  try {
    const { nombre, direccion, productos, total, modo, observacion, metodoPago } = req.body;
    
    console.log("🔍 DEBUG - Ticket final delivery:", { 
      nombre, 
      direccion, 
      modo, 
      total, 
      metodoPago,
      productosCount: productos.length 
    });

    // Generar el ticket final
    const contenido = generarTicketFinalDelivery({
      nombre,
      direccion,
      productos,
      total,
      modo,
      observacion,
      metodoPago,
    });
    
    // Imprimir en la impresora de cocina (IP_COCINA)
    console.log("📄 Enviando ticket final a COCINA:", IP_COCINA);
    const resultado = await imprimirTicket(IP_COCINA, contenido);
    
    console.log("✅ Ticket final impreso:", resultado);

    res.json({
      success: true,
      message: "Ticket final impreso correctamente",
      result: resultado,
    });
  } catch (err) {
    console.error("❌ Error en print-final-delivery:", err);
    res.status(500).json({ error: "Error al imprimir ticket final", message: err.message });
  }
});

// 🧾 Ruta para imprimir ticket de pago (ticket final)
app.post("/print-payment", async (req, res) => {
  try {
    const { mesa, productos, total, metodoPago, nombreCliente, propina, descuento } = req.body;
    
    console.log("🔍 DEBUG - Ticket de pago:", { 
      mesa, 
      total, 
      metodoPago,
      nombreCliente,
      productosCount: productos.length 
    });

    // Generar el ticket de pago
    const contenido = generarTicketPago({
      mesa,
      productos,
      total,
      metodoPago,
      nombreCliente: nombreCliente || "Cliente",
      propina: propina || 0,
      descuento: descuento || 0,
    });
    
    // Imprimir en la impresora de cocina (IP_COCINA)
    console.log("📄 Enviando ticket de pago a COCINA:", IP_COCINA);
    const resultado = await imprimirTicket(IP_COCINA, contenido);
    
    console.log("✅ Ticket de pago impreso:", resultado);

    res.json({
      success: true,
      message: "Ticket de pago impreso correctamente",
      result: resultado,
    });
  } catch (err) {
    console.error("❌ Error en print-payment:", err);
    res.status(500).json({ error: "Error al imprimir ticket de pago", message: err.message });
  }
});


app.listen(PORT, () => {
  console.log(
    `🖨️  Servidor local de impresión corriendo en http://localhost:${PORT}`
  );
});

process.on("uncaughtException", (err) => {
  console.error("❌ Excepción no atrapada:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("❌ Rechazo de promesa no manejado:", reason);
});