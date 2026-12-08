import { isNotOut, isOut, lockDrop, noteReleaseAfter, noteReleaseBefore, onSale, stateOf, withOnline } from '../src/drops/release.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { makeDrop, minutes } from './helpers/drops.js';
import { makeProduct } from './helpers/products.js';

describe('What is on sale (e2e)', () => {
  let context: TestApp;
  let prisma: TestApp['prisma'];

  beforeEach(async () => {
    context = await createTestApp();
    ({ prisma } = context);
  });
  afterEach(() => context.app.close());

  const hoodie = (name: string, status: 'live' | 'draft' = 'live', firstLiveAt: Date | null = null) => makeProduct(prisma, { name, status, firstLiveAt });

  it('says the same thing as a filter and as a function', async () => {
    const now = minutes(0);
    await hoodie('sans drop');
    await hoodie('brouillon sans drop', 'draft');
    await makeDrop(prisma, { name: 'sans date', hoodies: [await hoodie('dans un drop sans date')] });
    await makeDrop(prisma, { name: 'avant', releaseAt: minutes(1), hoodies: [await hoodie('une minute avant')] });
    await makeDrop(prisma, { name: 'à la minute', releaseAt: now, hoodies: [await hoodie('à la minute')] });
    await makeDrop(prisma, { name: 'après', releaseAt: minutes(-1), hoodies: [await hoodie('une minute après'), await hoodie('brouillon dans un drop sorti', 'draft')] });
    await makeDrop(prisma, { name: 'en attente', releaseAt: minutes(-2), hoodies: [await hoodie('brouillon en attente', 'draft')] });
    await makeDrop(prisma, { name: 'en attente et vide', releaseAt: minutes(-3) });
    await makeDrop(prisma, { name: 'sorti puis vidé', releaseAt: minutes(-4), releasedAt: minutes(-4) });

    const sold = await prisma.product.findMany({ where: onSale(now), orderBy: { name: 'asc' } });
    expect(sold.map((product) => product.name).sort()).toEqual(['sans drop', 'à la minute', 'une minute après'].sort());

    const names = async (where: ReturnType<typeof isOut>) => (await prisma.drop.findMany({ where })).map((drop) => drop.name).sort();
    const drops = await prisma.drop.findMany({ include: withOnline });
    const inState = (out: boolean) => drops.filter((drop) => (stateOf(drop, now) === 'out') === out).map((drop) => drop.name).sort();
    expect(await names(isOut(now))).toEqual(['après', 'sorti puis vidé', 'à la minute'].sort());
    expect(inState(true)).toEqual(await names(isOut(now)));
    expect(inState(false)).toEqual(await names(isNotOut(now)));
  });

  it('writes down the planned time of a release nobody touched, once', async () => {
    const [online, dated, draft] = [await hoodie('en ligne'), await hoodie('déjà daté', 'live', minutes(-500)), await hoodie('brouillon', 'draft')];
    const id = await makeDrop(prisma, { releaseAt: minutes(-30), hoodies: [online, dated, draft] });
    const later = new Date();

    await prisma.$transaction(async (tx) => {
      await lockDrop(tx, id);
      await noteReleaseBefore(tx, id, later);
      await noteReleaseBefore(tx, id, later);
    });

    expect(await prisma.drop.findUniqueOrThrow({ where: { id } })).toMatchObject({ releasedAt: minutes(-30) });
    const firstLiveAt = async (productId: string) => (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).firstLiveAt;
    expect(await firstLiveAt(online)).toEqual(minutes(-30));
    expect(await firstLiveAt(dated)).toEqual(minutes(-500));
    expect(await firstLiveAt(draft)).toBeNull();
  });

  it('writes down the real time when the drop has just come out', async () => {
    const online = await hoodie('en ligne');
    const id = await makeDrop(prisma, { releaseAt: minutes(-30), hoodies: [online] });
    const now = new Date();
    await prisma.$transaction((tx) => noteReleaseAfter(tx, id, now));
    expect(await prisma.drop.findUniqueOrThrow({ where: { id } })).toMatchObject({ releasedAt: now });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: online } })).toMatchObject({ firstLiveAt: now });
  });

  it('dates a hoodie that joins a drop already out', async () => {
    const late = await hoodie('arrivé après');
    const id = await makeDrop(prisma, { releaseAt: minutes(-30), releasedAt: minutes(-30), hoodies: [late] });
    const now = new Date();
    await prisma.$transaction((tx) => noteReleaseAfter(tx, id, now));
    expect(await prisma.drop.findUniqueOrThrow({ where: { id } })).toMatchObject({ releasedAt: minutes(-30) });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: late } })).toMatchObject({ firstLiveAt: now });
  });

  it.each([
    ['planned', { releaseAt: 30 }],
    ['undated', {}],
  ])('writes nothing for a %s drop', async (_title, { releaseAt }: { releaseAt?: number }) => {
    const online = await hoodie('prêt');
    const id = await makeDrop(prisma, { releaseAt: releaseAt === undefined ? null : minutes(releaseAt), hoodies: [online] });
    await prisma.$transaction(async (tx) => {
      await noteReleaseBefore(tx, id, new Date());
      await noteReleaseAfter(tx, id, new Date());
    });
    expect(await prisma.drop.findUniqueOrThrow({ where: { id } })).toMatchObject({ releasedAt: null });
    expect(await prisma.product.findUniqueOrThrow({ where: { id: online } })).toMatchObject({ firstLiveAt: null });
  });

  it("can't delete a drop that still has hoodies, nor plan two at the same minute", async () => {
    const id = await makeDrop(prisma, { releaseAt: minutes(5), hoodies: [await hoodie('dedans')] });
    await expect(prisma.drop.delete({ where: { id } })).rejects.toThrow();
    await expect(makeDrop(prisma, { releaseAt: minutes(5) })).rejects.toThrow();
  });
});
