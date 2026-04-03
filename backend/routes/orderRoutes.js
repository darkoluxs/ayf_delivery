import express from "express";
import { PrismaClient } from "@prisma/client";

const router = express.Router();
const prisma = new PrismaClient();
const ALLOWED_STATUS = ["pending", "preparing", "ready", "delivered", "cancelled"];

const sendOrderNotification = async (order) => {
  const token = process.env.WA_ACCESS_TOKEN;
  const phoneNumberId = process.env.WA_PHONE_NUMBER_ID;
  const toPhone = process.env.WA_TO_PHONE;
  const templateName = process.env.WA_TEMPLATE_NAME || "hello_world";
  const templateLang = process.env.WA_TEMPLATE_LANG || "en_US";
  const sendTemplateFirst = (process.env.WA_SEND_TEMPLATE_FIRST || "true").toLowerCase() === "true";
  const orderTemplateName = process.env.WA_ORDER_TEMPLATE_NAME || "";
  if (!token || !phoneNumberId || !toPhone) {
    console.warn("WhatsApp notification skipped: missing WA env vars");
    return;
  }

  const localDate = new Date(order.createdAt).toLocaleString("es-AR");
  const productsText = Array.isArray(order.products)
  ? order.products.map((p) => `${p.nombre} ($${p.precio})`).join(", ")
  : "";

  const bodyText = [
    `Nuevo pedido #${order.id}`,
    `Cliente: ${order.user?.name || "Anonimo"}`,
    `Telefono cliente: ${order.phone || "Sin dato"}`,
    `Fecha y hora: ${localDate}`,
    `Total: $${Number(order.total).toLocaleString("es-AR")}`,
    "",
    "Productos:",
    productsText,
  ].join("\n");

  const compactProducts = Array.isArray(order.products)
    ? order.products.map((p) => `${p.nombre} $${p.precio}`).join(" | ").slice(0, 950)
    : "Sin detalle";

  const sendMessage = async (payload) =>
    fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

  try {
    // Si hay plantilla de pedido aprobada, priorizar esa para que llegue con datos
    // incluso fuera de la ventana de 24h.
    if (orderTemplateName) {
      const templateOrderResponse = await sendMessage({
        messaging_product: "whatsapp",
        to: toPhone,
        type: "template",
        template: {
          name: orderTemplateName,
          language: { code: templateLang },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: String(order.id) },
                { type: "text", text: order.user?.name || "Anonimo" },
                { type: "text", text: order.phone || "Sin dato" },
                { type: "text", text: localDate },
                { type: "text", text: `$${Number(order.total).toLocaleString("es-AR")}` },
                { type: "text", text: compactProducts },
              ],
            },
          ],
        },
      });

      if (!templateOrderResponse.ok) {
        const templateOrderError = await templateOrderResponse.text();
        console.error("WhatsApp order template error:", templateOrderResponse.status, templateOrderError);
        return;
      }

      console.log(`WhatsApp order template sent for order #${order.id}`);
      return;
    }

    if (sendTemplateFirst) {
      const templateResponse = await sendMessage({
        messaging_product: "whatsapp",
        to: toPhone,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLang },
        },
      });

      if (!templateResponse.ok) {
        const templateError = await templateResponse.text();
        console.error("WhatsApp template error:", templateResponse.status, templateError);
      }
    }

    const response = await sendMessage({
      messaging_product: "whatsapp",
      to: toPhone,
      type: "text",
      text: { body: bodyText },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("WhatsApp API error:", response.status, errorText);
      return;
    }

    console.log(`WhatsApp notification sent for order #${order.id}`);
  } catch (error) {
    console.error("Error enviando notificacion WhatsApp:", error.message);
  }
};

// GET /api/orders - Admin list all orders
router.get("/", async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: { user: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/orders - Create order from frontend
router.post("/", async (req, res) => {
  try {
    const { products, total, phone, userId } = req.body;
    const created = await prisma.order.create({
      data: { products, total, phone, userId: userId || null },
      include: { user: true },
    });
    await sendOrderNotification(created);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/orders/:id - Update status (admin)
router.patch("/:id", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: "ID de pedido inválido" });
    }
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({ error: "Estado inválido" });
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status }
    });
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/orders/:id/cancel - Cancel order from admin button
router.patch("/:id/cancel", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: "ID de pedido inválido" });
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status: "cancelled" }
    });
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
