import { NextResponse } from "next/server";

const LOCAL_PRINT_URL =
  process.env.LOCAL_PRINT_URL ||
  "https://mastiff-enabled-rationally.ngrok-free.app";

export async function POST(req) {
  try {
    const { nombre, direccion, observacion, productos, total, hora, fecha, metodoPago, modo, ip, mostrarPrecio } =
      await req.json();

    // Enviar a la impresora específica usando el servidor externo
    const response = await fetch(
      `${LOCAL_PRINT_URL.replace(/\/$/, "")}/printdelivery`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({
          nombre,
          direccion,
          observacion,
          productos,
          total,
          hora,
          fecha,
          metodoPago,
          modo,
          ip,
          mostrarPrecio,
        }),
      }
    );

    const data = await response.json();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Error en /api/printdelivery:", error);
    return NextResponse.json({ error: "Error en impresión" }, { status: 500 });
  }
}


