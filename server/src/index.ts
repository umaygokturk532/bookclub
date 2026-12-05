import "dotenv/config";
import express from "express";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Hello from the Bookclub server" });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});