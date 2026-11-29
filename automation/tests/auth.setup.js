import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';

test('Авторизация учётной записью из .env', async ({ page, context }) => {
  if (!process.env.TEST_USER || !process.env.TEST_PASSWORD) {
    throw new Error('Заполните TEST_USER и TEST_PASSWORD в локальном .env (см. .env.example).');
  }
  await page.goto('/fl/');
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Войти или зарегистрироваться', exact: true }).click();
  const login = await popupPromise;
  await login.getByPlaceholder('Логин', { exact: true }).fill(process.env.TEST_USER);
  await login.getByPlaceholder('Пароль', { exact: true }).fill(process.env.TEST_PASSWORD);
  const closed = login.waitForEvent('close', { timeout: 60_000 });
  await login.getByRole('button', { name: 'Войти', exact: true }).click();
  await closed;
  await page.goto('/fl/accounts');
  await expect(page.getByRole('button', { name: 'Добавить запись', exact: true })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  await fs.mkdir('.auth', { recursive: true });
  await context.storageState({ path: '.auth/user.json' });
});
