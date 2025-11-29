import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

const basicAuthHeader =
  "Basic " +
  Buffer.from(
    `${process.env.BLACKCAT_PUBLIC_KEY}:${process.env.BLACKCAT_SECRET_KEY}`
  ).toString("base64");

app.post("/checkout", async (req, res) => {
  try {
    const { items, customer } = req.body;

    if (!items?.length) {
      return res.status(400).json({ error: "Itens são obrigatórios." });
    }

    if (!customer) {
      return res.status(400).json({ error: "Cliente é obrigatório." });
    }

    const formattedItems = items.map((item) => ({
      title: item.name,
      unitPrice: Math.round(item.unit_price * 100),
      quantity: item.quantity,
      tangible: true,
      externalRef: String(item.id),
    }));

    const payload = {
      amount: formattedItems.reduce(
        (t, i) => t + i.unitPrice * i.quantity,
        0
      ),
      paymentMethod: "pix",
      currency: "BRL",
      customer: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone.replace(/\D/g, ""),
        document: {
          type: "cpf",
          number: customer.cpf.replace(/\D/g, ""),
        },
      },
      items: formattedItems,
    };

    const response = await fetch(
      "https://api.blackcatpagamentos.com/v1/transactions",
      {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: basicAuthHeader,
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(400).json({ error: data });
    }

    return res.json({ qrcode: data.pix.qrcode });
  } catch (err) {
    console.error("ERRO NO BACKEND:", err);
    res.status(500).json({ error: "Erro interno no servidor" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log("🔥 Backend rodando na porta " + PORT)
);
