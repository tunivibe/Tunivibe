import { RunAgain, runSave, type Tx } from '../src/common/saving.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeProduct } from './helpers/products.js';

describe('Running a save again (e2e)', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.app.close();
  });

  it('ends both saves when each waits for the other', async () => {
    const [a, b] = [await makeProduct(t.prisma), await makeProduct(t.prisma)];
    const lock = (tx: Tx, id: string) => tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id}::uuid FOR UPDATE`;
    let tries = 0;
    let holding = 0;
    let bothHold!: () => void;
    const both = new Promise<void>((resolve) => (bothHold = resolve));

    const save = (first: string, second: string) =>
      runSave(t.prisma, async (tx) => {
        tries++;
        await lock(tx, first);
        if (++holding === 2) bothHold();
        await both;
        await lock(tx, second);
        return first;
      });

    expect(await Promise.all([save(a, b), save(b, a)])).toEqual([a, b]);
    expect(tries).toBeGreaterThan(2);
  });

  it('runs again when asked to, and undoes the first try', async () => {
    const id = await makeProduct(t.prisma, { name: 'Avant' });
    let tries = 0;
    await runSave(t.prisma, async (tx) => {
      const { name } = await tx.product.findUniqueOrThrow({ where: { id } });
      await tx.product.update({ where: { id }, data: { name: `${name} et après` } });
      if (++tries < 3) throw new RunAgain();
    });
    expect((await t.prisma.product.findUniqueOrThrow({ where: { id } })).name).toBe('Avant et après');
  });

  it('gives up after ten tries, and at once for anything else', async () => {
    let tries = 0;
    await expect(runSave(t.prisma, () => Promise.reject(tries++ < 100 ? new RunAgain() : new Error('too many')))).rejects.toThrow(RunAgain);
    expect(tries).toBe(10);
    tries = 0;
    await expect(runSave(t.prisma, () => Promise.reject(new Error(`try ${++tries}`)))).rejects.toThrow('try 1');
  });
});
