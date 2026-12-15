import test from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookie = res.headers.get("set-cookie");
  return { status: res.status, cookie: cookie ? cookie.split(";")[0] : "" };
}

test("1. Unauthenticated access to protected APIs returns 401", async () => {
  const res = await fetch(`${BASE_URL}/api/auth/me`);
  assert.equal(res.status, 401);
});

test("2. Admin vs Calling Employee RBAC enforcement", async () => {
  const emp = await login("arjun@intakeresearch.in", "Employee@123456");
  assert.equal(emp.status, 200);

  const empLeads = await fetch(`${BASE_URL}/api/leads`, {
    headers: { Cookie: emp.cookie },
  });
  assert.equal(empLeads.status, 403);

  const empAgreements = await fetch(`${BASE_URL}/api/agreements`, {
    headers: { Cookie: emp.cookie },
  });
  assert.equal(empAgreements.status, 403);
});

test("3. Compliance role can access agreements but not Admin employee management", async () => {
  const comp = await login("compliance@intakeresearch.in", "Compliance@123456");
  assert.equal(comp.status, 200);

  const ag = await fetch(`${BASE_URL}/api/agreements`, {
    headers: { Cookie: comp.cookie },
  });
  assert.equal(ag.status, 200);

  const emp = await fetch(`${BASE_URL}/api/employees`, {
    headers: { Cookie: comp.cookie },
  });
  assert.equal(emp.status, 403);
});

test("4. Admin can access leads, attendance team board, invoices, and reports", async () => {
  const admin = await login("admin@intakeresearch.in", "Admin@123456");
  assert.equal(admin.status, 200);

  const [leads, team, invoices, reports] = await Promise.all([
    fetch(`${BASE_URL}/api/leads`, { headers: { Cookie: admin.cookie } }),
    fetch(`${BASE_URL}/api/attendance/team`, { headers: { Cookie: admin.cookie } }),
    fetch(`${BASE_URL}/api/invoices`, { headers: { Cookie: admin.cookie } }),
    fetch(`${BASE_URL}/api/reports`, { headers: { Cookie: admin.cookie } }),
  ]);

  assert.equal(leads.status, 200);
  assert.equal(team.status, 200);
  assert.equal(invoices.status, 200);
  assert.equal(reports.status, 200);
});

test("5. Calling Employee attendance & workspace endpoints work", async () => {
  const emp = await login("priya@intakeresearch.in", "Employee@123456");
  assert.equal(emp.status, 200);

  const [ws, att, leave] = await Promise.all([
    fetch(`${BASE_URL}/api/workspace`, { headers: { Cookie: emp.cookie } }),
    fetch(`${BASE_URL}/api/attendance/today`, { headers: { Cookie: emp.cookie } }),
    fetch(`${BASE_URL}/api/leave`, { headers: { Cookie: emp.cookie } }),
  ]);

  assert.equal(ws.status, 200);
  assert.equal(att.status, 200);
  assert.equal(leave.status, 200);
});

