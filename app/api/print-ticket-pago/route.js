import { NextResponse } from "next/server";

const LOCAL_PRINT_URL =
  process.env.LOCAL_PRINT_URL?.trim() ||
  "https://mastiff-enabled-rationally.ngrok-free.app";

export async function POST(req) {
  try {
    const body = await req.json();
    const response = await fetch(
      `${LOCAL_PRINT_URL.replace(/\/$/, "")}/print-payment`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify(body),
      }
    );

    const responseText = await response.text();
    let data = responseText;
    try {
      data = responseText ? JSON.parse(responseText) : null;
    } catch {}

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "El servidor de impresión respondió con un error",
          upstreamStatus: response.status,
          upstreamBody: data,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    console.error("Error al conectar con el servidor de impresión:", err);
    return NextResponse.json(
      {
        error: "No se pudo conectar con el servidor de impresión",
        message: err.message,
      },
      { status: 502 }
    );
  }
}
