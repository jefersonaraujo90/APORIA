import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToCharacterBag,
  computeBagWeightKg,
  consumeItemFromCharacterBag,
  countBagItems,
  createInitialPartyBags,
  CRPG_PARTY_ALL_IDS,
  getCharacterBagItems,
  transferItemBetweenBags,
} from './partyBags';

describe('Individual Character Party Bags Engine', () => {
  it('initializes distinct individual bags for all 6 CRPG party characters', () => {
    const bags = createInitialPartyBags();
    for (const id of CRPG_PARTY_ALL_IDS) {
      const items = getCharacterBagItems(bags, id);
      assert.ok(items.length >= 3, `${id} should have individual starter items`);
      assert.ok(computeBagWeightKg(items) > 0);
    }
    // Verify bags are genuinely separate per character
    assert.notDeepEqual(bags.samira, bags.perola);
    assert.notDeepEqual(bags.ari, bags.vicent);
  });

  it('adds, stacks, consumes, and transfers items between individual character bags', () => {
    let bags = createInitialPartyBags();
    const samiraInitialCount = countBagItems(bags.samira);

    // Add a collected exploration relic exclusively to Samira's bag
    bags = addItemToCharacterBag(bags, 'samira', {
      id: 'hibisco_amarelo',
      name: 'Hibisco Amarelo',
      compartment: 'I',
      category: 'reliquia',
      quantity: 1,
      weightKg: 0.1,
      iconKind: 'flower',
      description: 'Flor colhida no quarto de Rosewood.',
    });
    assert.equal(countBagItems(bags.samira), samiraInitialCount + 1);
    assert.ok(!bags.ari.some((i) => i.id === 'hibisco_amarelo'));

    // Transfer 1 unit from Samira to Ari
    const moved = transferItemBetweenBags(bags, 'samira', 'ari', 'hibisco_amarelo');
    assert.equal(moved.moved, true);
    bags = moved.nextBags;
    assert.ok(!bags.samira.some((i) => i.id === 'hibisco_amarelo'));
    assert.ok(bags.ari.some((i) => i.id === 'hibisco_amarelo'));

    // Consume 1 unit of Samira's bandage (quantity 3 -> 2)
    const used = consumeItemFromCharacterBag(bags, 'samira', 'samira_atadura_linho');
    assert.equal(used.consumed?.hpRestore, 450);
    const remaining = used.nextBags.samira.find((i) => i.id === 'samira_atadura_linho');
    assert.equal(remaining?.quantity, 2);
  });
});
