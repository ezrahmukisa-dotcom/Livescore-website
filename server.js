const express = require("express");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.SPORTAPI_KEY;

app.use(express.static(__dirname));

// CACHE STORAGE
const fixtureCache = new Map();
const logoCache = new Map();
const pendingRequests = new Map();

// CACHE SETTINGS
const FIXTURE_CACHE_TIME = 15 * 60 * 1000; // 15 minutes
const LOGO_CACHE_TIME = 24 * 60 * 60 * 1000; // 24 hours

// FOOTBALL FIXTURES
app.get("/api/fixtures", async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Invalid date format." });
    }

    const cached = fixtureCache.get(date);

    if (cached && Date.now() < cached.expiry) {
        return res.json(cached.data);
    }

    if (pendingRequests.has(date)) {
        try {
            const data = await pendingRequests.get(date);
            return res.json(data);
        } catch (error) {
            if (cached) return res.json(cached.data);
            return res.status(503).json({ error: "Unable to load fixtures." });
        }
    }

    if (!API_KEY) {
        if (cached) return res.json(cached.data);
        return res.status(500).json({ error: "SportAPI key is missing." });
    }

    try {
        const request = (async () => {
            const response = await fetch(
                `https://sportapi.ai/api/fixtures/date/${date}`,
                {
                    headers: { "X-Api-Key": API_KEY },
                    signal: AbortSignal.timeout(15000)
                }
            );

            if (!response.ok) {
                throw new Error(`SportAPI error: ${response.status}`);
            }

            const data = await response.json();

            fixtureCache.set(date, {
                data,
                expiry: Date.now() + FIXTURE_CACHE_TIME
            });

            return data;
        })();

        pendingRequests.set(date, request);

        const data = await request;
        res.json(data);

    } catch (error) {
        console.error("Fixtures error:", error.message);

        if (cached) {
            return res.json(cached.data);
        }

        res.status(503).json({
            error: "Unable to load fixtures. Please try again later."
        });

    } finally {
        pendingRequests.delete(date);
    }
});

// TEAM LOGOS
app.get("/api/teams/:id/logo", async (req, res) => {
    try {
        const id = req.params.id;

        if (!/^\d+$/.test(id)) {
            return res.status(400).send("Invalid team ID");
        }

        const cached = logoCache.get(id);

        if (cached && Date.now() < cached.expiry) {
            res.set("Content-Type", cached.contentType);
            return res.send(cached.image);
        }

        if (!API_KEY) {
            return res.status(500).send("SportAPI key is missing.");
        }

        const response = await fetch(
            `https://sportapi.ai/api/teams/${id}/logo`,
            {
                headers: { "X-Api-Key": API_KEY },
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {
            if (cached) {
                res.set("Content-Type", cached.contentType);
                return res.send(cached.image);
            }

            return res.status(response.status).send("Logo unavailable");
        }

        const contentType =
            response.headers.get("content-type") || "image/png";

        const image = Buffer.from(await response.arrayBuffer());

        logoCache.set(id, {
            image,
            contentType,
            expiry: Date.now() + LOGO_CACHE_TIME
        });

        res.set("Content-Type", contentType);
        res.send(image);

    } catch (error) {
        console.error("Logo error:", error.message);
        res.status(500).send("Unable to load team logo");
    }
});

// START SERVER
app.listen(PORT, () => {
    console.log(`LiveScore running on port ${PORT}`);
});