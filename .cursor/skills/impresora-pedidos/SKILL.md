---
name: impresora-pedidos
description: Routes kitchen tickets to the correct local printer endpoints. Tavolo uses /print. Pedido restaurante and delivery use /printdelivery. Use when changing print flows, tickets, impresora/index.js, MesaModal, RestauranteForm, or DeliveryForm.
---

# Impresora de pedidos

## Rutas

- **Tavolo** (`MesaModal`): `POST /api/print` → servidor local `/print`. No mezclar con pedidos.
- **Pedido restaurante** y **delivery**: `POST /api/printdelivery` → servidor local `/printdelivery` (alias `/print-delivery`).

Pedido restaurante lo toma como `/print` that does: y es printdelivery creo.
ya que es ageno a tavolo que si maneja print

## Contrato

| Origen | Endpoint | `modo` | Tickets |
|---|---|---|---|
| Tavolo | `/print` | — | Lógica de cocina/parrilla existente. No cambiar salvo pedido explícito. |
| Pedido restaurante | `/printdelivery` | `retiro` | 2 tickets: con precio y total, y sin precio ni total. Nombre, comida, forma de pago. |
| Delivery | `/printdelivery` | `envio` | 2 tickets: con precio y total, y sin precio ni total. Nombre, dirección, comida, observación, forma de pago. |

## No hacer

- No enviar pedido restaurante a `/print`.
- No cambiar el flujo de tavolo para “arreglar” pedidos.
