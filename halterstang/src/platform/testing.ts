/**
 * Alleen voor tests: zet in het omringende describe-blok voor elke test de artifact-vlag aan en daarna terug zoals hij
 * was, zodat hij niet weglekt naar andere tests.
 */
export function withArtifactTarget(): void {
  let before: string | undefined;
  beforeEach(() => {
    before = process.env.EXPO_PUBLIC_HS_TARGET;
    process.env.EXPO_PUBLIC_HS_TARGET = 'artifact';
  });
  afterEach(() => {
    if (before === undefined) delete process.env.EXPO_PUBLIC_HS_TARGET;
    else process.env.EXPO_PUBLIC_HS_TARGET = before;
  });
}
