import { NextResponse } from "next/server";
import { getPrintServerUrl, printHeaders } from "@/lib/printServer";

function esPedidoMostrador(body) {
	if (body?.origen === "pedido" || body?.modo === "retiro") return true;
	const mesa = body?.mesa;
	return typeof mesa === "string" && /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(mesa);
}

export async function POST(req) {
	try {
		const body = await req.json();
		const printUrl = getPrintServerUrl();
		const path = esPedidoMostrador(body) ? "/printdelivery" : "/print";
		const payload = esPedidoMostrador(body)
			? {
					...body,
					nombre: body.nombre || body.mesa,
					modo: body.modo || "retiro",
				}
			: body;

		const response = await fetch(`${printUrl}${path}`, {
			method: "POST",
			headers: printHeaders(),
			body: JSON.stringify(payload),
		});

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
		console.error("Error al conectar con servidor local:", err);
		return NextResponse.json(
			{
				error: "No se pudo conectar con el servidor de impresión",
				message: err.message,
			},
			{ status: 502 }
		);
	}
}
