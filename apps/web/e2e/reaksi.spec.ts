import { execFileSync } from 'node:child_process';
import { test, expect, type Page } from '@playwright/test';

const API_BASE = 'http://127.0.0.1:3101/api/v1';
const TEST_PSQL_URL =
  'postgresql://reaksi_app:axFxDrMYfqLiy%2BkyEfSoEufSyScp9tgZewFYTUNKBF0%3D@127.0.0.1:5433/reaksi_corp_test';

const RUN_ID = Date.now().toString();
const DIRECTOR_EMAIL = `pw-dir-${RUN_ID}@reaksi.test`;
const DIRECTOR_PASS = 'Director123!';
const SUP1_EMAIL = `pw-sup1-${RUN_ID}@reaksi.test`;
const SUP2_EMAIL = `pw-sup2-${RUN_ID}@reaksi.test`;
const SUP_PASS = 'Supervisor123!';

const WORKER_NAME = `PW Worker ${RUN_ID}`;
const DIR_PROJECT_NAME = `PW Taman Director ${RUN_ID}`;
const SUP1_PROJECT_NAME = `PW Taman Sup1 ${RUN_ID}`;
const SUP2_PROJECT_NAME = `PW Taman Sup2 ${RUN_ID}`;

let directorToken = '';
let dirProjectId = '';
let sup1ProjectId = '';
let sup2ProjectId = '';
let workerId = '';

function runPsql(sql: string) {
  execFileSync('psql', [TEST_PSQL_URL, '-v', 'ON_ERROR_STOP=1', '-c', sql], {
    stdio: 'pipe',
  });
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
}

test.describe('REAKSI CORP Complete Browser E2E', () => {
  test.beforeAll(async ({ request }) => {
    // Seed test Director into reaksi_corp_test via existing seed script
    execFileSync('npx', ['tsx', 'prisma/seed.ts'], {
      cwd: '../api',
      env: {
        ...process.env,
        DATABASE_URL:
          'postgresql://reaksi_app:axFxDrMYfqLiy+kyEfSoEufSyScp9tgZewFYTUNKBF0=@localhost:5433/reaksi_corp_test?schema=public',
        DIRECTOR_NAME: 'PW Director',
        DIRECTOR_EMAIL,
        DIRECTOR_PASSWORD: DIRECTOR_PASS,
      },
      stdio: 'pipe',
    });

    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: DIRECTOR_EMAIL, password: DIRECTOR_PASS },
    });
    expect(loginRes.ok()).toBeTruthy();
    const loginBody = await loginRes.json();
    directorToken = loginBody.accessToken ?? loginBody.access_token;

    const authHeaders = { Authorization: `Bearer ${directorToken}` };

    // Create 2 supervisors & 1 worker
    await request.post(`${API_BASE}/users/supervisors`, {
      headers: authHeaders,
      data: { name: 'PW Sup One', email: SUP1_EMAIL, password: SUP_PASS },
    });
    await request.post(`${API_BASE}/users/supervisors`, {
      headers: authHeaders,
      data: { name: 'PW Sup Two', email: SUP2_EMAIL, password: SUP_PASS },
    });

    const workerRes = await request.post(`${API_BASE}/workers`, {
      headers: authHeaders,
      data: {
        name: WORKER_NAME,
        phone: '081200001111',
        defaultJobTitle: 'Tukang Taman',
      },
    });
    expect(workerRes.ok()).toBeTruthy();
    workerId = (await workerRes.json()).id;

    // Create projects for Supervisor 1 and Supervisor 2
    const p1Res = await request.post(`${API_BASE}/projects`, {
      headers: authHeaders,
      data: {
        name: SUP1_PROJECT_NAME,
        description: 'Proyek khusus Supervisor 1',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        contractValue: '120000000',
        initialCapital: '60000000',
        supervisorEmail: SUP1_EMAIL,
      },
    });
    expect(p1Res.ok()).toBeTruthy();
    sup1ProjectId = (await p1Res.json()).id;

    const p2Res = await request.post(`${API_BASE}/projects`, {
      headers: authHeaders,
      data: {
        name: SUP2_PROJECT_NAME,
        description: 'Proyek khusus Supervisor 2',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        contractValue: '90000000',
        initialCapital: '45000000',
        supervisorEmail: SUP2_EMAIL,
      },
    });
    expect(p2Res.ok()).toBeTruthy();
    sup2ProjectId = (await p2Res.json()).id;
  });

  test.afterAll(async () => {
    const ids = [dirProjectId, sup1ProjectId, sup2ProjectId]
      .filter(Boolean)
      .map((id) => `'${id}'`)
      .join(',');

    if (ids) {
      runPsql(`DELETE FROM "Attendance" WHERE "projectId" IN (${ids});`);
      runPsql(`DELETE FROM "Expense" WHERE "projectId" IN (${ids});`);
      runPsql(`DELETE FROM "ProjectPayment" WHERE "projectId" IN (${ids});`);
      runPsql(
        `DELETE FROM "PayrollDetail" WHERE "payrollId" IN (SELECT id FROM "Payroll" WHERE "projectId" IN (${ids}));`,
      );
      runPsql(`DELETE FROM "Payroll" WHERE "projectId" IN (${ids});`);
      runPsql(`DELETE FROM "Project" WHERE id IN (${ids});`);
    }
    if (workerId) {
      runPsql(`DELETE FROM "Worker" WHERE id = '${workerId}';`);
    }
    runPsql(
      `DELETE FROM "User" WHERE email IN ('${DIRECTOR_EMAIL}', '${SUP1_EMAIL}', '${SUP2_EMAIL}');`,
    );
  });

  test('1. Authentication, validation, 401 handling, and logout', async ({
    page,
  }) => {
    // Invalid login
    await loginViaUi(page, DIRECTOR_EMAIL, 'WrongPass123!');
    await expect(page.getByRole('alert')).toBeVisible();

    // Valid login & redirect to /dashboard
    await loginViaUi(page, DIRECTOR_EMAIL, DIRECTOR_PASS);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole('heading', { name: 'Global Dashboard' }),
    ).toBeVisible();

    // Centralized 401 handling when JWT becomes invalid mid-session
    await page.evaluate(() => {
      localStorage.setItem('reaksi_token', 'expired.invalid.jwt');
    });
    await page.goto('/dashboard/projects');
    await expect(page).toHaveURL(/\/login$/);

    // Login again and test logout
    await loginViaUi(page, DIRECTOR_EMAIL, DIRECTOR_PASS);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('2. Director full workflow: Dashboard, Create Project, Workspace, Ops, Payroll, Lifecycle & AI Gate', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await loginViaUi(page, DIRECTOR_EMAIL, DIRECTOR_PASS);
    await expect(page).toHaveURL(/\/dashboard$/);

    // Verify Global Dashboard summary cards
    await expect(page.getByText('Total Proyek')).toBeVisible();
    await expect(page.getByText('Total Contract Value')).toBeVisible();
    await expect(page.getByText('Total Actual Expenses')).toBeVisible();

    // Open Project List & Create New Project
    await page
      .getByRole('navigation', { name: 'Navigasi Utama' })
      .getByRole('link', { name: 'Projects' })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/projects$/);
    await page.getByRole('link', { name: '+ New Project' }).click();
    await expect(page).toHaveURL(/\/dashboard\/projects\/new$/);

    await page.getByLabel('Nama Proyek').fill(DIR_PROJECT_NAME);
    await page.getByLabel('Deskripsi (Opsional)').fill('Proyek E2E Director');
    await page.getByLabel('Tanggal Mulai').fill('2026-12-01');
    await page.getByLabel('Tanggal Selesai').fill('2026-12-31');
    await page.getByLabel('Nilai Kontrak (Rp)').fill('200000000');
    await page.getByLabel('Modal Awal Acuan (Rp)').fill('100000000');
    await page.getByLabel('Supervisor').selectOption(SUP1_EMAIL);
    await page.getByRole('button', { name: 'Simpan Proyek' }).click();

    await expect(page).toHaveURL(/\/dashboard\/projects\/[0-9a-f-]+$/);
    dirProjectId = page.url().split('/').pop() ?? '';
    expect(dirProjectId).toBeTruthy();

    await expect(
      page.getByRole('heading', { name: DIR_PROJECT_NAME }),
    ).toBeVisible();
    await expect(
      page.getByText('ACTIVE', { exact: true }).first(),
    ).toBeVisible();

    // ACTIVE: AI 7 Day Reports button is visible and works
    const aiBtn = page.getByRole('button', { name: '7 Day Reports' });
    await expect(aiBtn).toBeVisible();
    await aiBtn.click();
    await expect(
      page.getByRole('heading', { name: 'Ringkasan 7 Day Reports' }),
    ).toBeVisible({ timeout: 20_000 });

    // Create Attendance in Project Workspace
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Attendance' })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/dashboard/projects/${dirProjectId}/attendance$`),
    );

    const attDateInput = page.getByLabel('Tanggal Presensi');
    await attDateInput.fill('2026-12-02');
    await page.getByRole('button', { name: 'Submit Attendance' }).click();

    const attDialog = page.getByRole('dialog');
    await attDialog.getByLabel('Pekerja').selectOption({ label: WORKER_NAME });
    await attDialog.getByLabel('Upah Harian').fill('150000');
    await attDialog.getByLabel('Jam Lembur').fill('2');
    await attDialog.getByLabel('Upah Lembur').fill('50000');
    await attDialog.getByRole('button', { name: 'Simpan Presensi' }).click();
    await expect(attDialog).toBeHidden();
    await expect(page.getByRole('cell', { name: WORKER_NAME })).toBeVisible();

    // Create Expense in Project Workspace
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Expenses' })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/dashboard/projects/${dirProjectId}/expenses$`),
    );
    await page.getByLabel('Tanggal Pengeluaran').fill('2026-12-02');
    await page.getByRole('button', { name: 'Add Expense' }).click();

    const expDialog = page.getByRole('dialog');
    await expDialog.getByLabel('Deskripsi').fill('Tanah taman E2E');
    await expDialog.getByLabel('Nominal (Rp)').fill('500000');
    await expDialog.getByRole('button', { name: 'Simpan Pengeluaran' }).click();
    await expect(expDialog).toBeHidden();
    await expect(
      page.getByRole('cell', { name: 'Tanah taman E2E' }),
    ).toBeVisible();

    // Daily Reports view
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Daily Reports' })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/dashboard/projects/${dirProjectId}/reports$`),
    );
    await page.goto(`/dashboard/projects/${dirProjectId}/reports/2026-12-02`);
    await expect(
      page.getByRole('cell', { name: WORKER_NAME }),
    ).toBeVisible();
    await expect(
      page.getByRole('cell', { name: 'Tanah taman E2E' }),
    ).toBeVisible();

    // Payroll Management: Generate Payroll & inspect Payroll Detail
    await page
      .getByRole('navigation', { name: 'Navigasi Utama' })
      .getByRole('link', { name: 'Payroll' })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/payroll$/);

    await page.getByRole('button', { name: 'Generate Payroll' }).first().click();
    const payDialog = page.getByRole('dialog');
    await payDialog.getByLabel('Proyek').selectOption(dirProjectId);
    await payDialog.getByLabel('Tanggal Mulai').fill('2026-12-01');
    await payDialog.getByLabel('Tanggal Akhir').fill('2026-12-07');
    await payDialog
      .getByRole('button', { name: 'Generate Payroll' })
      .click();

    await expect(page).toHaveURL(/\/dashboard\/payroll\/[0-9a-f-]+$/);
    await expect(
      page.getByRole('heading', { name: 'Payroll Detail' }),
    ).toBeVisible();
    await expect(page.getByRole('cell', { name: WORKER_NAME })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Cetak Rekap Payroll' }),
    ).toBeVisible();

    // Lifecycle ACTIVE -> RETENTION
    await page.goto(`/dashboard/projects/${dirProjectId}`);
    await page.getByRole('button', { name: 'Mulai Masa Retensi' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Ya, Konfirmasi' })
      .click();
    await expect(
      page.getByText('RETENTION', { exact: true }).first(),
    ).toBeVisible();

    // RETENTION: AI 7 Day Reports button must NOT be present
    await expect(
      page.getByRole('button', { name: '7 Day Reports' }),
    ).toHaveCount(0);

    // RETENTION: Operational Attendance & Expense still available
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Expenses' })
      .click();
    await page.getByLabel('Tanggal Pengeluaran').fill('2026-12-10');
    await page.getByRole('button', { name: 'Add Expense' }).click();
    const retExpDialog = page.getByRole('dialog');
    await retExpDialog.getByLabel('Deskripsi').fill('Pupuk masa retensi');
    await retExpDialog.getByLabel('Nominal (Rp)').fill('250000');
    await retExpDialog
      .getByRole('button', { name: 'Simpan Pengeluaran' })
      .click();
    await expect(retExpDialog).toBeHidden();
    await expect(
      page.getByRole('cell', { name: 'Pupuk masa retensi' }),
    ).toBeVisible();

    // Fixture: mark retentionEndsAt as ended in reaksi_corp_test so Director can complete
    runPsql(
      `UPDATE "Project" SET "retentionEndsAt" = '2020-01-01' WHERE id = '${dirProjectId}';`,
    );
    await page.goto(`/dashboard/projects/${dirProjectId}`);
    await page.getByRole('button', { name: 'Selesaikan Proyek' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Ya, Konfirmasi' })
      .click();
    await expect(
      page.getByText('COMPLETED', { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText('Seluruh data historis bersifat read-only'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: '7 Day Reports' }),
    ).toHaveCount(0);

    // COMPLETED: operational write buttons hidden
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Attendance' })
      .click();
    await expect(
      page.getByRole('button', { name: 'Submit Attendance' }),
    ).toHaveCount(0);

    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Expenses' })
      .click();
    await expect(
      page.getByRole('button', { name: 'Add Expense' }),
    ).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
  });

  test('3. Supervisor workflow: Assigned projects only, Ops, no Payroll, no Lifecycle controls', async ({
    page,
  }) => {
    await loginViaUi(page, SUP1_EMAIL, SUP_PASS);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole('heading', { name: 'Supervisor Dashboard' }),
    ).toBeVisible();

    // Supervisor sees assigned project, NOT Supervisor 2's project
    await expect(page.getByText(SUP1_PROJECT_NAME)).toBeVisible();
    await expect(page.getByText(SUP2_PROJECT_NAME)).toHaveCount(0);

    // Payroll menu not visible & direct URL blocked
    await expect(
      page
        .getByRole('navigation', { name: 'Navigasi Utama' })
        .getByRole('link', { name: 'Payroll' }),
    ).toHaveCount(0);
    await page.goto('/dashboard/payroll');
    await expect(page).toHaveURL(/\/dashboard$/);

    // Other supervisor's project cannot be accessed
    await page.goto(`/dashboard/projects/${sup2ProjectId}`);
    await expect(
      page.getByRole('heading', { name: 'Proyek Tidak Ditemukan' }),
    ).toBeVisible();

    // Open assigned project workspace
    await page.goto(`/dashboard/projects/${sup1ProjectId}`);
    await expect(
      page.getByRole('heading', { name: SUP1_PROJECT_NAME }),
    ).toBeVisible();

    // Supervisor must NOT see lifecycle transition buttons
    await expect(
      page.getByRole('button', { name: 'Mulai Masa Retensi' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Selesaikan Proyek' }),
    ).toHaveCount(0);

    // Supervisor creates Attendance
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Attendance' })
      .click();
    await page.getByLabel('Tanggal Presensi').fill('2026-12-05');
    await page.getByRole('button', { name: 'Submit Attendance' }).click();
    const attDialog = page.getByRole('dialog');
    await attDialog.getByLabel('Pekerja').selectOption({ label: WORKER_NAME });
    await attDialog.getByLabel('Upah Harian').fill('150000');
    await attDialog.getByRole('button', { name: 'Simpan Presensi' }).click();
    await expect(attDialog).toBeHidden();
    await expect(page.getByRole('cell', { name: WORKER_NAME })).toBeVisible();

    // Supervisor creates Expense
    await page
      .getByRole('navigation', { name: 'Navigasi Proyek' })
      .getByRole('link', { name: 'Expenses' })
      .click();
    await page.getByLabel('Tanggal Pengeluaran').fill('2026-12-05');
    await page.getByRole('button', { name: 'Add Expense' }).click();
    const expDialog = page.getByRole('dialog');
    await expDialog.getByLabel('Deskripsi').fill('Biaya lapangan Sup1');
    await expDialog.getByLabel('Nominal (Rp)').fill('300000');
    await expDialog.getByRole('button', { name: 'Simpan Pengeluaran' }).click();
    await expect(expDialog).toBeHidden();
    await expect(
      page.getByRole('cell', { name: 'Biaya lapangan Sup1' }),
    ).toBeVisible();

    // Supervisor views Daily Report detail
    await page.goto(`/dashboard/projects/${sup1ProjectId}/reports/2026-12-05`);
    await expect(
      page.getByRole('cell', { name: WORKER_NAME }),
    ).toBeVisible();
    await expect(
      page.getByRole('cell', { name: 'Biaya lapangan Sup1' }),
    ).toBeVisible();
  });
});
