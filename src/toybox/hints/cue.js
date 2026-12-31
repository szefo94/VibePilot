/**
 * What the co-pilot knows about the two games on straw (toybox/copilotHints.js). He neither drives nor shoots here: the tank finds its place by
 * itself, and rooms/cuePlay.js turns it to a good shot and stops the strength where it should be. What is left is one key.
 */
export default {
    frame({ stage }) { return { act: 'fire', ready: stage.cue.game.turn === 0, tap: true, helm: {} }; },
};
