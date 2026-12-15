import { PrismaClient, Role } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

async function hashDevPassword(password: string): Promise<string> {
  return hash(password, {
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  });
}

async function main() {
  console.log("Seeding Intake Research CRM database...");

  // 1. Default Shift
  const defaultShift = await prisma.shift.upsert({
    where: { id: "shift-default" },
    update: {},
    create: {
      id: "shift-default",
      name: "Standard Market Shift",
      startTime: "09:30",
      endTime: "18:30",
      graceMinutes: 15,
      fullDayMinHours: 8.0,
      halfDayMinHours: 4.0,
      maxBreakMinutes: 60,
      weeklyOffDays: [0], // Sunday
      isDefault: true,
    },
  });

  // 2. Leave Types
  const leaveTypesData = [
    { name: "Casual", yearlyQuota: 12, monthlyAccrual: 1, carryForwardMax: 0, isPaid: true },
    { name: "Sick", yearlyQuota: 8, monthlyAccrual: 0, carryForwardMax: 0, isPaid: true },
    { name: "Earned", yearlyQuota: 15, monthlyAccrual: 1.25, carryForwardMax: 15, isPaid: true },
    { name: "Unpaid", yearlyQuota: 365, monthlyAccrual: 0, carryForwardMax: 0, isPaid: false },
    { name: "Comp Off", yearlyQuota: 10, monthlyAccrual: 0, carryForwardMax: 5, isPaid: true },
  ];

  const leaveTypes = [];
  for (const lt of leaveTypesData) {
    const record = await prisma.leaveType.upsert({
      where: { name: lt.name },
      update: {},
      create: lt,
    });
    leaveTypes.push(record);
  }

  // 3. Users (Dev Seed Only)
  const usersSeed = [
    {
      employeeCode: "IR-ADM-001",
      name: "Vikramaditya Mehta",
      email: "admin@intakeresearch.in",
      mobile: "9820010001",
      passwordHash: await hashDevPassword("Admin@123456"),
      role: Role.ADMIN,
      canDownloadReports: true,
      canExportLeads: true,
      shiftId: defaultShift.id,
    },
    {
      employeeCode: "IR-CMP-001",
      name: "Ananya Deshmukh",
      email: "compliance@intakeresearch.in",
      mobile: "9820010002",
      passwordHash: await hashDevPassword("Compliance@123456"),
      role: Role.COMPLIANCE,
      canDownloadReports: true,
      canExportLeads: false,
      shiftId: defaultShift.id,
    },
    {
      employeeCode: "IR-EMP-001",
      name: "Arjun Kapoor",
      email: "arjun@intakeresearch.in",
      mobile: "9820010003",
      passwordHash: await hashDevPassword("Employee@123456"),
      role: Role.CALLING_EMPLOYEE,
      dailyLeadLimit: 100,
      canDownloadReports: false,
      canExportLeads: false,
      shiftId: defaultShift.id,
    },
    {
      employeeCode: "IR-EMP-002",
      name: "Priya Nair",
      email: "priya@intakeresearch.in",
      mobile: "9820010004",
      passwordHash: await hashDevPassword("Employee@123456"),
      role: Role.CALLING_EMPLOYEE,
      dailyLeadLimit: 100,
      canDownloadReports: false,
      canExportLeads: false,
      shiftId: defaultShift.id,
    },
  ];

  const currentYear = new Date().getFullYear();

  for (const u of usersSeed) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: u,
    });

    for (const lt of leaveTypes) {
      await prisma.leaveBalance.upsert({
        where: {
          userId_leaveTypeId_year: {
            userId: user.id,
            leaveTypeId: lt.id,
            year: currentYear,
          },
        },
        update: {},
        create: {
          userId: user.id,
          leaveTypeId: lt.id,
          year: currentYear,
          allocated: lt.yearlyQuota,
          used: 0,
          carriedOver: 0,
        },
      });
    }

    const notifCount = await prisma.notification.count({ where: { userId: user.id } });
    if (notifCount === 0) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: "Welcome to Intake Research CRM",
          body: "Your workspace is active. All actions are logged and secured.",
          link: "/",
        },
      });
    }
  }

  // 4. Sample Services
  const servicesSeed = [
    {
      id: "srv-equity-prime",
      name: "Equity Research Prime",
      description: "Institutional-grade equity research reports and positional calls.",
      durationDays: 90,
      price: 25000,
      gstApplicable: true,
      gstRate: 18,
      termsAndConds: "Subject to SEBI Research Analyst disclosures and MITC.",
    },
    {
      id: "srv-fno-desk",
      name: "F&O Institutional Desk",
      description: "Index & stock derivatives research with risk-managed hedging strategies.",
      durationDays: 30,
      price: 15000,
      gstApplicable: true,
      gstRate: 18,
      termsAndConds: "Subject to SEBI Research Analyst disclosures and MITC.",
    },
  ];

  for (const srv of servicesSeed) {
    await prisma.service.upsert({
      where: { id: srv.id },
      update: {},
      create: srv,
    });
  }

  console.log("Seed completed.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

