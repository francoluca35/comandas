import { NextResponse } from "next/server";

const LOCAL_PRINT_URL =
  process.env.LOCAL_PRINT_URL ||
  "https://mastiff-enabled-rationally.ngrok-free.app";

export async function POST(req) {
  try {
    const body = await req.json();

    const response = await fetch(
      `${LOCAL_PRINT_URL.replace(/\/$/, "")}/print-delivery`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify(body),
      }
    );

    const data = await response.text();
    return NextResponse.json({ success: true, message: data });
  } catch (err) {
    console.error("Error al conectar con servidor local:", err);
    return NextResponse.json(
      { error: "Error al imprimir desde Vercel" },
      { status: 500 }
    );
  }
}
