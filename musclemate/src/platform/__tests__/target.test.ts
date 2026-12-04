import { artifactText, isArtifact } from '../target';
import { withArtifactTarget } from '../testing';

describe('target', () => {
  it('is zonder vlag de iPhone-app, zonder artifactteksten', () => {
    expect(isArtifact()).toBe(false);
    expect(artifactText('noFoodDatabase')).toBe('');
  });

  describe('met de artifact-vlag', () => {
    withArtifactTarget();

    it('leest de vlag bij elke aanroep', () => {
      expect(isArtifact()).toBe(true);
      expect(artifactText('noFoodDatabase')).toBe('De productdatabase is in deze versie niet beschikbaar.');
    });
  });

  it('zet de vlag na een artifacttest terug', () => {
    expect(process.env.EXPO_PUBLIC_HS_TARGET).toBeUndefined();
    expect(isArtifact()).toBe(false);
  });
});
