require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "GymManagement",
  dateStrings: true
});

const tables = {
  members: { table: "Members", id: "MemberID", cols: ["FirstName", "LastName", "Age", "City"],
    list: "SELECT * FROM Members ORDER BY MemberID" },
  plans: { table: "Plans", id: "PlanID", cols: ["PlanName", "Fee"],
    list: "SELECT * FROM Plans ORDER BY Fee" },
  memberships: { table: "Memberships", id: "MembershipID", cols: ["MemberID", "PlanID"],
    list: `SELECT s.MembershipID, s.MemberID, s.PlanID,
      CONCAT(m.FirstName, ' ', m.LastName) AS Member, p.PlanName, p.Fee
      FROM Memberships s JOIN Members m USING (MemberID) JOIN Plans p USING (PlanID)
      ORDER BY s.MembershipID` }
};

// Runs a query and turns database errors into readable messages
const handle = (work) => async (req, res) => {
  const t = tables[req.params.name];
  if (!t) return res.status(404).json({ error: "Not found" });
  try {
    res.json(await work(t, req));
  } catch (e) {
    const message = e.code === "ER_DUP_ENTRY" ? "This record already exists."
      : ["ER_CHECK_CONSTRAINT_VIOLATED", "ER_CONSTRAINT_FAILED"].includes(e.code) ? "Age must be 16 or more, and fee above 0."
      : e.message;
    res.status(400).json({ error: message });
  }
};
const values = (t, body) => t.cols.map((c) => String(body[c] ?? "").trim() || null);

app.get("/api/:name", handle(async (t) => (await db.query(t.list))[0]));
app.post("/api/:name", handle(async (t, req) => {
  const marks = t.cols.map(() => "?").join(",");
  await db.execute(`INSERT INTO ${t.table} (${t.cols}) VALUES (${marks})`, values(t, req.body));
  return { success: true };
}));
app.put("/api/:name/:id", handle(async (t, req) => {
  const set = t.cols.map((c) => `${c}=?`).join(",");
  await db.execute(`UPDATE ${t.table} SET ${set} WHERE ${t.id}=?`,
    [...values(t, req.body), req.params.id]);
  return { success: true };
}));
app.delete("/api/:name/:id", handle(async (t, req) => {
  await db.execute(`DELETE FROM ${t.table} WHERE ${t.id}=?`, [req.params.id]);
  return { success: true };
}));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Gym Management System running at http://localhost:${port}`));
