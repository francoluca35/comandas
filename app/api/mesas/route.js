import { NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

import { numerarMesasPorSeccion, obtenerTipoMesa } from "@/utils/mesas";

export async function POST(req) {
  try {
    const {
      codigo,
      cliente,
      productos,
      metodoPago,
      total,
      estado,
      hora,
      fecha,
    } = await req.json();

    const client = await clientPromise;
    const db = client.db("comandas");

    const mesasDoc = await db.collection("tables").findOne({});
    const tipo = obtenerTipoMesa(mesasDoc, codigo);

    if (!tipo) {
      return NextResponse.json(
        { error: "Mesa no encontrada" },
        { status: 404 }
      );
    }

    const mesasActualizadas = mesasDoc[tipo].map((mesa) =>
      mesa.codigo === codigo
        ? {
            ...mesa,
            cliente,
            productos,
            metodoPago,
            total,
            estado,
            hora,
            fecha,
          }
        : mesa
    );

    await db
      .collection("tables")
      .updateOne(
        { _id: mesasDoc._id },
        { $set: { [tipo]: mesasActualizadas } }
      );

    await db.collection("datos_clientes").insertOne({
      fecha: new Date().toLocaleDateString("es-AR"),
      cliente,
      comida: productos
        .filter((p) => p.tipo !== "bebida")
        .map((p) => p.nombre)
        .join(", "),
      bebida: productos
        .filter((p) => p.tipo === "bebida")
        .map((p) => p.nombre)
        .join(", "),
      total,
      metodoPago,
      timestamp: new Date(),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error actualizando mesa:", error);
    return NextResponse.json(
      { error: "Error en el servidor" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const client = await clientPromise;
    const db = client.db("comandas");
    const mesas = await db.collection("tables").find({}).toArray();
    const mesasNumeradas = [];

    for (const doc of mesas) {
      const numerado = {
        ...doc,
        ...numerarMesasPorSeccion(doc),
      };

      const hayCambio =
        JSON.stringify(doc.mesaAdentro || []) !==
          JSON.stringify(numerado.mesaAdentro) ||
        JSON.stringify(doc.mesaAdentro2 || []) !==
          JSON.stringify(numerado.mesaAdentro2) ||
        JSON.stringify(doc.mesaAfuera || []) !==
          JSON.stringify(numerado.mesaAfuera);

      if (hayCambio) {
        await db.collection("tables").updateOne(
          { _id: doc._id },
          {
            $set: {
              mesaAdentro: numerado.mesaAdentro,
              mesaAdentro2: numerado.mesaAdentro2,
              mesaAfuera: numerado.mesaAfuera,
            },
          }
        );
      }

      mesasNumeradas.push(numerado);
    }

    return NextResponse.json(mesasNumeradas);
  } catch (error) {
    return NextResponse.json(
      { error: "Error al obtener las mesas" },
      { status: 500 }
    );
  }
}
