// Each character is one cell. '#' wall, ' ' open air, '_' floor, 'T' torch, '~' loose floor, '^' spikes, 'X' slicing blade, a-f plate that
// opens gate A-F, 'p' red bottle (heal), '*' gold bottle (one more heart), 'K' sword, 'L' lantern (checkpoint), 1-3 R guards, '@' start, '>' stairs, 'W' window
export const LEVELS = [
  { id: 'cells', name: 'The Cells', line: 'The Regent locked the sunrise in an hourglass. Gabe wakes under the palace with thirty minutes of night left.', hold: 7, map: [
    '#########################################',
    '#@_T__W_  _T__~~_T_  __a_T__A_T___T__  ##',
    '########__####__###__################__ #',
    '##  _T__^___T_B__W_  _T__b__T_K__T______#',
    '##__ ##############__####################',
    '####__T_L__1___T_p_  _T_^__^_T__1__T_>_##',
    '###################__####################',
    '#########################################'] },
  { id: 'cistern', name: 'The Cistern', line: 'Every drop in Galandria passes through here. So does everything that falls.', hold: 7, sword: 1, map: [
    '##########################################',
    '#@_T__~~~_T_^_^_T__  _X_T__a_  _T_A_T_  ##',
    '######^^^##########^^########^^#######__ #',
    '##  _T_1__B_T_  _L_T_X__X_T__b_ _2_T_____#',
    '##____ #######^^###############^##########',
    '#*_~~__T_p__  _T_^_X_^_T__  __T_3__T__>_##',
    '###^^#######^^############^^##############',
    '##########################################'] },
  { id: 'roofs', name: 'The Roofs', line: 'Moon, wind, and a long way down.', hold: 7, sword: 1, map: [
    '                                                                           ',
    '                                   __T_c__  _C_2__T_  _~~_  _L_X_1_T__>_   ',
    '             _*         _T_L__  __######  ########  ####  ############   ',
    '@_T__  _W_  ___  _1_T___######  ########  ########  ####  ############   ',
    '#####  ###  ###  #############  ########  ########  ####  ############   ',
    '#####  ###  ###  #############  ########  ########  ####  ############   '] },
  { id: 'tower', name: 'The Clock Tower', line: 'The great clock still runs. Somebody has been oiling the blades.', hold: 7, sword: 1, map: [
    '##########################',
    '# _L_T_X_X_^____T_2_X_T_>#',
    '#__T_B_~~~_T_b__X_3_T__ ##',
    '# _T_2__X_X_T_^__^_p__T__#',
    '#____T_A_~~_T__a_X__T_L_ #',
    '#@_T_X__T_^_X_T__1__T____#',
    '##########################'] },
  { id: 'throne', name: 'The Hour Room', line: 'One hourglass. One Regent. One sunrise.', hold: 7, sword: 1, map: [
    '########################################',
    '#@_T_X_^_X_p_L_T_  _T____R____T____>_###',
    '#################^^#####################',
    '########################################'] }
];
