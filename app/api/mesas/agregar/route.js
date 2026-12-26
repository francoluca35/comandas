import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";
import { numerarMesasPorSeccion } from "@/utils/mesas";

export async function POST(req) {
	try {
		const { tipo, cantidad } = await req.json();
		const tipoSanitizado = tipo.trim();

		const tiposValidos = ["mesaAdentro", "mesaAdentro2", "mesaAfuera"];
		if (!tiposValidos.includes(tipoSanitizado)) {
			return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
		}

		const client = await clientPromise;
		const db = client.db("comandas");

		const mesasDoc = await db.collection("tables").findOne({});
		const mesaAdentro = mesasDoc.mesaAdentro || [];
		const mesaAdentro2 = mesasDoc.mesaAdentro2 || [];
		const mesaAfuera = mesasDoc.mesaAfuera || [];

		const nuevasMesas = Array.from({ length: cantidad }, () => ({
			estado: "libre",
			cliente: null,
			productos: [],
			metodoPago: "",
			total: 0,
			hora: "",
			fecha: "",
		}));

		const actualizado = numerarMesasPorSeccion({
			mesaAdentro:
				tipoSanitizado === "mesaAdentro"
					? [...mesaAdentro, ...nuevasMesas]
					: mesaAdentro,
			mesaAdentro2:
				tipoSanitizado === "mesaAdentro2"
					? [...mesaAdentro2, ...nuevasMesas]
					: mesaAdentro2,
			mesaAfuera:
				tipoSanitizado === "mesaAfuera"
					? [...mesaAfuera, ...nuevasMesas]
					: mesaAfuera,
		});

		await db.collection("tables").updateOne(
			{ _id: mesasDoc._id },
			{
				$set: actualizado,
			}
		);

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Error agregando mesas:", error);
		return NextResponse.json(
			{ error: "Error en el servidor" },
			{ status: 500 }
		);
	}
}
