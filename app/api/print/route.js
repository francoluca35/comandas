import { NextResponse } from "next/server";

const LOCAL_PRINT_URL =
  process.env.LOCAL_PRINT_URL ||
  "https://mastiff-enabled-rationally.ngrok-free.app";

function printHeaders() {
  return {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { ip } = body;

    // Si se especifica una IP, usar la ruta específica para impresión por IP
    if (ip) {
      const response = await fetch(
        `${LOCAL_PRINT_URL.replace(/\/$/, "")}/print`,
        {
          method: "POST",
          headers: printHeaders(),
          body: JSON.stringify(body),
        }
      );

      const data = await response.json();
      return NextResponse.json({ success: true, data });
    }

    // Si no hay IP, usar la ruta normal
    const response = await fetch(
      `${LOCAL_PRINT_URL.replace(/\/$/, "")}/print`,
      {
        method: "POST",
        headers: printHeaders(),
        body: JSON.stringify(body),
      }
    );

    const data = await response.json();
    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("Error al conectar con servidor local:", err);
    return NextResponse.json(
      { error: "Error al imprimir desde Vercel" },
      { status: 500 }
    );
  }
}
