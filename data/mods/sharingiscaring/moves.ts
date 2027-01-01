export const Moves: import('../../../sim/dex-moves').ModdedMoveDataTable = {
	poltergeist: {
		inherit: true,
		onTry(source, target) {
			return !!target.item || [...target.volatiles.keys()].some(volatile => volatile.startsWith('item:'));
		},
	},
};
