import clientPromise from "@/lib/mongodb";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const { totalPedido, pagoCliente, paymentId } = await req.json();

    const total = Number(totalPedido);
    const recibido = Number(pagoCliente);
    if (
      !Number.isFinite(total) ||
      !Number.isFinite(recibido) ||
      total < 0 ||
      recibido < total ||
      typeof paymentId !== "string" ||
      !paymentId.trim()
    ) {
      return NextResponse.json(
        { error: "El total, el monto recibido o el identificador de pago no son válidos." },
        { status: 400 }
      );
    }

    const vuelto = recibido - total;
    const paymentKey = paymentId.trim();
    const ahora = new Date();

    const client = await clientPromise;
    const db = client.db("comandas");

    await db.collection("cajaRegistradora").updateOne(
      {},
      [
        {
          $set: {
            montoActual: {
              $add: [
                { $ifNull: ["$montoActual", 0] },
                {
                  $cond: [
                    {
                      $in: [
                        paymentKey,
                        { $ifNull: ["$cobrosProcesados", []] },
                      ],
                    },
                    0,
                    total,
                  ],
                },
              ],
            },
            cobrosProcesados: {
              $cond: [
                {
                  $in: [
                    paymentKey,
                    { $ifNull: ["$cobrosProcesados", []] },
                  ],
                },
                { $ifNull: ["$cobrosProcesados", []] },
                {
                  $concatArrays: [
                    { $ifNull: ["$cobrosProcesados", []] },
                    [paymentKey],
                  ],
                },
              ],
            },
            fechaActualizacion: ahora,
          },
        },
      ],
      { upsert: true }
    );

    await db.collection("ingresosDiarios").updateOne(
      { _id: paymentKey },
      {
        $setOnInsert: {
          fecha: ahora.toLocaleDateString("es-AR"),
          hora: ahora.toLocaleTimeString("es-AR"),
          montoIngresado: total,
          totalPedido: total,
          pagoCliente: recibido,
          vuelto,
          timestamp: ahora,
        },
      },
      { upsert: true }
    );

    return NextResponse.json({ success: true, vuelto });
  } catch (err) {
    console.error("Error al registrar cobro efectivo:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
