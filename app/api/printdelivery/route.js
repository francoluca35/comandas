import { NextResponse } from "next/server";
import { getPrintServerUrl, printHeaders } from "@/lib/printServer";

export async function POST(req) {
	try {
		const body = await req.json();
		const printUrl = getPrintServerUrl();

		const response = await fetch(`${printUrl}/printdelivery`, {
			method: "POST",
			headers: printHeaders(),
			body: JSON.stringify({
				...body,
				modo: body.modo || "envio",
			}),
		});

		const responseText = await response.text();
		let data = responseText;
		try {
			data = responseText ? JSON.parse(responseText) : null;
		} catch {}

		if (!response.ok) {
			console.error("Impresora local error:", response.status, data);
			return NextResponse.json({
				success: false,
				error: "El servidor de impresión respondió con un error",
				upstreamStatus: response.status,
				upstreamBody: data,
			});
		}

		return NextResponse.json({ success: true, data });
	} catch (error) {
		console.error("Error en /api/printdelivery:", error);
		return NextResponse.json({
			success: false,
			error: "No se pudo conectar con la impresora local",
			message: error.message,
		});
	}
}
