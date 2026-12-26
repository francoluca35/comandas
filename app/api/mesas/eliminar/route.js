import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { numerarMesasPorSeccion } from "@/utils/mesas";

export async function DELETE(req) {
	try {
		const { codigos } = await req.json();
		if (!Array.isArray(codigos) || codigos.length === 0) {
			return NextResponse.json(
				{ error: "Lista de códigos vacía" },
				{ status: 400 }
			);
		}

		const client = await clientPromise;
		const db = client.db("comandas");
		const mesasDoc = await db.collection("tables").findOne({});

		const actualizado = numerarMesasPorSeccion({
			mesaAdentro: (mesasDoc.mesaAdentro || []).filter(
				(m) => !codigos.includes(m.codigo)
			),
			mesaAdentro2: (mesasDoc.mesaAdentro2 || []).filter(
				(m) => !codigos.includes(m.codigo)
			),
			mesaAfuera: (mesasDoc.mesaAfuera || []).filter(
				(m) => !codigos.includes(m.codigo)
			),
		});

		await db.collection("tables").updateOne(
			{ _id: mesasDoc._id },
			{
				$set: actualizado,
			}
		);

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Error eliminando mesas:", error);
		return NextResponse.json(
			{ error: "Error al eliminar mesas" },
			{ status: 500 }
		);
	}
}
