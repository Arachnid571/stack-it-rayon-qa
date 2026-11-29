import fs from 'node:fs';
import { test, expect } from './fixtures.js';

const cases = JSON.parse(fs.readFileSync(new URL('../../cases.json', import.meta.url), 'utf8'));
const title = id => {
  const item = cases.find(c => c.id === id);
  if (!item) throw new Error(`Не найден кейс ${id}`);
  return `${id}. [ALL] Адресный фонд. Район. ${item.title}`;
};
const cancel = app => app.page.getByRole('button', { name: 'Отмена', exact: true }).click();

test(title('1.1'), async ({ app }) => {
  await app.openCreate();
  await expect(app.nameField).toHaveValue('');
  await expect(app.numberField).toHaveValue(/^\d+$/);
  await expect(app.page.getByText('Параметры', { exact: true })).toBeVisible();
  await expect(app.page.getByRole('dialog').getByRole('table')).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'Внести', exact: true })).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'Отмена', exact: true })).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'close', exact: true })).toBeVisible();
  await cancel(app);
  await expect(app.nameField).not.toBeVisible();
});

test(title('1.2'), async ({ app }) => {
  const name = app.unique();
  await expect(app.row(name)).toHaveCount(0);
  await app.openCreate();
  await app.nameField.fill(name);
  await cancel(app);
  await expect(app.nameField).not.toBeVisible();
  await app.reload();
  await expect(app.row(name)).toHaveCount(0);
});

test(title('1.3'), async ({ app }) => {
  const name = app.unique();
  await app.openCreate();
  await app.nameField.fill(name);
  await app.page.getByRole('button', { name: 'close', exact: true }).click();
  await expect(app.nameField).not.toBeVisible();
  await app.reload();
  await expect(app.row(name)).toHaveCount(0);
});

test(title('1.4'), async ({ app }) => {
  const before = await app.rowIds();
  await app.openCreate();
  await app.page.getByRole('button', { name: 'Внести', exact: true }).click();
  await expect(app.page.getByText('Поле не может быть пустым', { exact: true })).toBeVisible();
  await expect(app.page.getByText('Район (создание)', { exact: true })).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'Внести', exact: true })).toBeDisabled();
  await cancel(app);
  expect(await app.rowIds()).toEqual(before);
});

test(title('1.5'), async ({ app }) => {
  const name = app.unique();
  await app.openCreate();
  await app.nameField.fill(name);
  await app.numberField.fill('');
  await app.nameField.click();
  await expect(app.page.getByText('Поле не может быть пустым', { exact: true })).toBeVisible();
  await expect(app.page.getByRole('button', { name: 'Внести', exact: true })).toBeDisabled();
  await expect(app.page.getByText('Район (создание)', { exact: true })).toBeVisible();
  await cancel(app);
  await expect(app.row(name)).toHaveCount(0);
});

test(title('1.6'), async ({ app }) => {
  const record = await app.create();
  await expect(app.nameField).not.toBeVisible();
  await expect(app.row(record.name)).toHaveCount(1);
  await app.reload();
  await expect(app.row(record.name)).toHaveCount(1);
  await app.edit(record.name);
  await expect(app.numberField).toHaveValue(record.number);
});

test(title('1.7'), async ({ app }) => {
  const record = await app.create();
  await app.edit(record.name);
  await expect(app.numberField).toHaveValue(record.number);
  await expect(app.page.getByRole('button', { name: 'Сохранить', exact: true })).toBeDisabled();
  await expect(app.page.getByRole('button', { name: 'Отмена', exact: true })).toBeEnabled();
  await cancel(app);
});

test(title('1.8'), async ({ app }) => {
  const record = await app.create();
  const updated = app.unique();
  const number = String(Number(record.number) + 1);
  const id = await app.row(record.name).getAttribute('id');
  const before = (await app.rowIds()).sort();
  await app.edit(record.name);
  await app.nameField.fill(updated);
  await app.numberField.fill(number);
  await app.nameField.click();
  await app.page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(app.nameField).not.toBeVisible();
  await expect(app.row(updated)).toHaveCount(1);
  await expect(app.row(record.name)).toHaveCount(0);
  await expect(app.row(updated)).toHaveAttribute('id', id);
  expect((await app.rowIds()).sort()).toEqual(before);
  await app.reload();
  await app.edit(updated);
  await expect(app.numberField).toHaveValue(number);
});

test(title('1.9'), async ({ app }) => {
  const record = await app.create();
  const cancelled = app.unique();
  await app.edit(record.name);
  await app.nameField.fill(cancelled);
  await cancel(app);
  await expect(app.nameField).not.toBeVisible();
  await expect(app.row(record.name)).toHaveCount(1);
  await expect(app.row(cancelled)).toHaveCount(0);
  await app.edit(record.name);
  await expect(app.numberField).toHaveValue(record.number);
});

test(title('1.10'), async ({ app }) => {
  const record = await app.create();
  await app.removePrompt(app.row(record.name));
  await app.page.getByRole('button', { name: 'Нет', exact: true }).click();
  await expect(app.page.getByText('Внимание', { exact: true })).not.toBeVisible();
  await expect(app.row(record.name)).toHaveCount(1);
  await app.reload();
  await expect(app.row(record.name)).toHaveCount(1);
});

test(title('1.11'), async ({ app }) => {
  const record = await app.create();
  const id = await app.row(record.name).getAttribute('id');
  const remaining = (await app.rowIds()).filter(value => value !== id).sort();
  await app.removePrompt(app.row(record.name));
  await app.confirmRemoval(app.row(record.name));
  expect((await app.rowIds()).sort()).toEqual(remaining);
  await app.reload();
  await expect(app.row(record.name)).toHaveCount(0);
  expect((await app.rowIds()).sort()).toEqual(remaining);
});

test(title('1.12'), async ({ app }, testInfo) => {
  testInfo.annotations.push({ type: 'issue', description: 'BUG-001: сохраняется название из пробелов' });
  const before = (await app.rowIds()).sort();
  await app.trackWhitespace();
  await app.openCreate();
  await app.nameField.fill('   ');
  await app.page.getByRole('button', { name: 'Внести', exact: true }).click();
  await expect(app.page.getByText('Поле не может быть пустым', { exact: true })).toBeVisible();
  await expect(app.page.getByText('Район (создание)', { exact: true })).toBeVisible();
  expect((await app.rowIds()).sort()).toEqual(before);
});
