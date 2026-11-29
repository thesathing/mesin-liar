// Shots: staged screenshot scenes. Each one plays the real simulation
// forward to a dramatic frozen moment and paints it, the way the starter
// stages its shots — never edited, never composited, only the live game.
// ?shot=flight|build|collapse|goal (with &seed= ignored, Matter is live).
export function stageShot(name, api) {
  if (name === 'flight') {
    api.loadCourse(0);
    api.preset('truck');
    api.setScreen('drive');
    // Lift the truck to the gap's lip, then let it fly across, frozen
    // mid-air over the chasm with rockets burning.
    api.nudge(480, -160);
    api.runSteps(45, { drive: 1, rockets: true });
    api.burst(720, 380, 14, '#f5c518');
  } else if (name === 'build') {
    api.loadCourse(0);
    api.preset('truck');
    api.setScreen('build');
  } else if (name === 'collapse') {
    api.loadCourse(1);
    api.preset('wrecker');
    api.setScreen('drive');
    // Drive the wrecker toward the tower, plant a bomb at its foot,
    // and freeze the tower mid-collapse.
    api.runSteps(60, { drive: 1, rockets: false });
    api.nudge(430, 0);
    api.runSteps(30, { drive: 1, rockets: false });
    api.placeBombAt(980, 600);
    api.runSteps(14, { drive: 0, rockets: false });
    api.detonateFirstBomb();
    api.runSteps(75, { drive: 0, rockets: false });
    api.burst(980, 480, 26, '#c0392b');
    api.burst(980, 540, 20, '#f5c518');
  } else if (name === 'goal') {
    api.loadCourse(2);
    api.preset('climber');
    api.setScreen('drive');
    api.runSteps(520, { drive: 1, rockets: true });
    api.burst(1120, 380, 22, '#27ae60');
    api.burst(1120, 420, 18, '#f5c518');
  }
  api.paintTwice();
}
