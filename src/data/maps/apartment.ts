import type { MapDef } from '../types';

/**
 * Stage 1: a studio above a shuttered laundromat.
 * x runs toward the lower right of the screen, y toward the lower left.
 */
export const APARTMENT: MapDef = {
  id: 'apartment',
  name: 'Apt 4C, Harrow Street',
  width: 8.4,
  depth: 6.6,
  wallHeight: 2.65,
  spawn: { x: 4.4, y: 2.35, facing: Math.PI * 0.25 },
  window: { x0: 2.75, x1: 4.75, h0: 0.95, h1: 2.2 },
  beamDir: [-0.3, -0.72, 0.62],
  floors: [
    { x0: 0, y0: 0, x1: 8.4, y1: 6.6, finish: 'planks' },
    { x0: 0, y0: 4.2, x1: 2.75, y1: 6.6, finish: 'lino' },
    { x0: 6.0, y0: 4.3, x1: 8.4, y1: 6.6, finish: 'tile' },
  ],
  walls: [
    { x0: 5.9, y0: 4.2, x1: 8.4, y1: 4.3, height: 1.2, finish: 'tile' },
    { x0: 5.9, y0: 4.3, x1: 6.0, y1: 4.85, height: 1.2, finish: 'tile' },
    { x0: 5.9, y0: 5.75, x1: 6.0, y1: 6.6, height: 1.2, finish: 'tile' },
  ],
  lights: [
    { id: 'ceiling', x: 4.6, y: 3.1, h: 2.12, intensity: 5.5, size: [0.05, 0.05, 0.05], color: [1.0, 0.70, 0.40], on: false, glow: 0.5 },
    { id: 'desk', x: 5.62, y: 0.42, h: 1.13, intensity: 1.35, size: [0.05, 0.05, 0.02], color: [1.0, 0.66, 0.34], on: true, glow: 0.45 },
    { id: 'bedside', x: 0.27, y: 1.85, h: 0.83, intensity: 1.0, size: [0.07, 0.07, 0.07], color: [1.0, 0.56, 0.26], on: true, glow: 0.5 },
    { id: 'kitchen', x: 0.24, y: 5.7, h: 1.40, intensity: 1.3, size: [0.03, 0.5, 0.01], color: [0.86, 1.0, 0.86], on: false, glow: 0.25 },
    { id: 'monitor', x: 6.2, y: 0.42, h: 1.08, intensity: 0.85, size: [0.22, 0.01, 0.13], color: [0.50, 0.78, 1.0], on: true, glow: 0.3 },
  ],
  objects: [
    { model: 'windowFrame', x: 3.75, y: 0, interaction: 'window' },
    { model: 'curtains', x: 3.75, y: 0.085 },
    { model: 'radiator', x: 3.75, y: 0.1 },

    { model: 'bed', x: 1.08, y: 0.82, rot: 90, interaction: 'bed' },
    { model: 'nightstand', x: 0.26, y: 1.82, rot: 90 },
    { model: 'tableLamp', x: 0.27, y: 1.85, h: 0.5, interaction: 'bedside' },
    { model: 'clothes', x: 2.35, y: 1.75, rot: 30 },
    { model: 'sneakers', x: 0.5, y: 2.35, rot: 80 },

    { model: 'desk', x: 6.1, y: 0.42 },
    { model: 'monitor', x: 6.2, y: 0.34, h: 0.74, interaction: 'computer' },
    { model: 'keyboard', x: 6.18, y: 0.6, h: 0.74, interaction: 'computer' },
    { model: 'pcTower', x: 7.1, y: 0.36, interaction: 'computer' },
    { model: 'deskLamp', x: 5.48, y: 0.26, h: 0.74, rot: 40, interaction: 'deskLamp' },
    { model: 'deskClutter', x: 6.66, y: 0.48, h: 0.74 },
    { model: 'officeChair', x: 6.12, y: 1.28, rot: 205 },
    { model: 'trashBin', x: 5.12, y: 0.32 },
    { model: 'corkboard', x: 6.15, y: 0.02, h: 1.55, interaction: 'corkboard' },
    { model: 'bookshelf', x: 7.85, y: 0.2 },

    { model: 'door', x: 0, y: 3.2, rot: 90, interaction: 'door' },
    { model: 'doormat', x: 0.42, y: 3.2, rot: 90 },
    { model: 'lightSwitch', x: 0.01, y: 2.5, h: 1.2, rot: 90, interaction: 'ceilingSwitch' },
    { model: 'coatHooks', x: 7.02, y: 0.01, h: 1.65 },

    { model: 'kitchenCounter', x: 0.33, y: 5.7, rot: 90 },
    { model: 'wallCabinet', x: 0.19, y: 5.7, h: 1.45, rot: 90, interaction: 'kitchenLight' },
    { model: 'kettle', x: 0.25, y: 5.18, h: 0.9, rot: 90, interaction: 'coffee' },
    { model: 'fridge', x: 0.35, y: 4.58, rot: 90, interaction: 'fridge' },
    { model: 'bar', x: 2.5, y: 5.6, rot: 90 },
    { model: 'barClutter', x: 2.5, y: 5.55, h: 1.02, rot: 90 },
    { model: 'stool', x: 3.05, y: 5.3 },
    { model: 'stool', x: 3.08, y: 5.98, rot: 30 },

    { model: 'rug', x: 4.35, y: 3.35 },
    { model: 'coffeeTable', x: 4.35, y: 3.35, rot: 0 },
    { model: 'takeout', x: 4.35, y: 3.35, h: 0.4 },
    { model: 'armchair', x: 5.75, y: 3.35, rot: -78 },
    { model: 'ceilingBulb', x: 4.6, y: 3.1, h: 2.12 },

    { model: 'boxes', x: 7.75, y: 3.6, rot: 0 },
    { model: 'plant', x: 7.95, y: 2.75 },
    { model: 'poster', x: 1.35, y: 0.015, h: 1.6 },

    { model: 'toilet', x: 6.85, y: 4.68 },
    { model: 'washbasin', x: 7.65, y: 4.52, interaction: 'mirror' },
    { model: 'shower', x: 7.93, y: 6.13 },
  ],
  interactions: [
    {
      id: 'computer', x: 6.3, y: 0.95, radius: 0.95, name: 'Computer', verb: 'Power on', verbOn: 'Power off',
      effect: { type: 'computer' },
      lines: ['Off. For eleven seconds, I am not losing money.', 'Good night, sweet volatility.'],
      linesOn: ['It boots. It wheezes. It believes in the blockchain.', 'Eleven years old, four gigs of RAM, and it still has better prospects than me.'],
    },
    {
      id: 'deskLamp', x: 5.45, y: 0.95, radius: 0.72, name: 'Desk lamp', verb: 'Switch on', verbOn: 'Switch off',
      effect: { type: 'toggleLight', light: 'desk' }, lines: [],
    },
    {
      id: 'bedside', x: 0.7, y: 2.05, radius: 0.7, name: 'Bedside lamp', verb: 'Switch on', verbOn: 'Switch off',
      effect: { type: 'toggleLight', light: 'bedside' }, lines: [],
    },
    {
      id: 'ceilingSwitch', x: 0.35, y: 2.62, radius: 0.6, name: 'Ceiling light', verb: 'Switch on', verbOn: 'Switch off',
      effect: { type: 'toggleLight', light: 'ceiling' },
      lines: [],
      linesOn: ['One bare bulb. The interrogation look.', 'Now everyone can see what I own. That was a mistake.'],
    },
    {
      id: 'bed', x: 1.45, y: 1.7, radius: 0.85, name: 'Bed', verb: 'Sleep until 07:00',
      effect: { type: 'sleep' }, sound: 'bed',
      lines: ['Slept like a baby. Woke up every two hours and cried.', 'Dreamed of a bank that returned my calls.', 'Rested. The debt kept its own hours.'],
    },
    {
      id: 'window', x: 3.75, y: 0.45, radius: 0.85, name: 'Window', verb: 'Look outside',
      verbOn: 'Step back',
      effect: { type: 'look', x: 3.75, y: 0, h: 1.5, zoom: 2.5 }, sound: 'curtain',
      lines: ['Forty thousand windows. Somebody up there owns a chair that matches.', 'One day I will look down on this street. Further down than the fourth floor.', 'The laundromat sign downstairs still says OPEN. The laundromat has not been, for years.'],
    },
    {
      id: 'door', x: 0.4, y: 3.3, radius: 0.72, name: 'Front door', verb: 'Check the peephole',
      effect: { type: 'none' }, sound: 'door',
      lines: ['The landlord slid a note under it. It just says "Hello." That is worse.', 'Nobody. Which is the best kind of visitor.', 'No reason to go out until I can afford to come back.'],
    },
    {
      id: 'corkboard', x: 6.95, y: 1.0, radius: 0.62, name: 'Business plan', verb: 'Review',
      effect: { type: 'none' }, sound: 'paper',
      lines: ['Step 1: coin. Step 2: a question mark. Step 3: yacht.', 'The red string connects everything. That is all string does.', 'Legal counsel: my cousin. Specialty: boats.'],
    },
    {
      id: 'fridge', x: 0.95, y: 4.5, radius: 0.72, name: 'Fridge', verb: 'Open',
      effect: { type: 'none' }, sound: 'fridge',
      lines: ['Mustard. One egg. The egg has seniority.', 'The light works. That is most of the nutrition in here.', 'Expired in March. So did my last startup.'],
    },
    {
      id: 'coffee', x: 0.9, y: 5.22, radius: 0.6, name: 'Kettle', verb: 'Make coffee',
      effect: { type: 'passTime', minutes: 10 }, sound: 'coffee',
      lines: ['Instant. Like the regret.', 'Tastes like a burnt spreadsheet. Perfect.', 'Breakfast, lunch and quarterly strategy.'],
    },
    {
      id: 'kitchenLight', x: 0.9, y: 5.95, radius: 0.68, name: 'Kitchen light', verb: 'Switch on', verbOn: 'Switch off',
      effect: { type: 'toggleLight', light: 'kitchen' }, lines: [],
    },
    {
      id: 'mirror', x: 7.6, y: 5.0, radius: 0.72, name: 'Washbasin', verb: 'Wash face',
      effect: { type: 'passTime', minutes: 5 }, sound: 'tap',
      lines: ['Founder. Visionary. Owner of one towel.', 'You look trustworthy. Remember this face. It is an asset.', 'Cold water only. It builds character, says the landlord.'],
    },
  ],
};
