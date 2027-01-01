const express = require("express");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTAPI_KEY;

app.use(express.static(__dirname));

// FOOTBALL FIXTURES
app.get("/api/fixtures", async (req, res) => {
    try {
        const date = req.query.date || new Date().toISOString().slice(0, 10);

        const response = await fetch(
            `https://sportapi.ai/api/fixtures/date/${date}`,
            {
                headers: { "X-Api-Key": API_KEY }
            }
        );

        const data = await response.json();
        res.status(response.status).json(data);

    } catch (error) {
        res.status(500).json({ error: "Unable to load fixtures." });
    }
});

// TEAM LOGOS
app.get("/api/teams/:id/logo", async (req, res) => {
    try {
        const id = req.params.id;

        if (!/^\d+$/.test(id)) {
            return res.status(400).send("Invalid team ID");
        }

        const response = await fetch(
            `https://sportapi.ai/api/teams/${id}/logo`,
            {
                headers: { "X-Api-Key": API_KEY }
            }
        );

        if (!response.ok) {
            return res.status(response.status).send("Logo unavailable");
        }

        res.set("Content-Type",
            response.headers.get("content-type") || "image/png"
        );

        const image = Buffer.from(await response.arrayBuffer());
        res.send(image);

    } catch (error) {
        console.error("Logo error:", error);
        res.status(500).send("Unable to load team logo");
    }
});

app.listen(PORT, () => {
    console.log(`LiveScore running at http://localhost:${PORT}`);
});