'use strict';

const assert = require('../../assert');
const { makeUser, destroyUser } = require('../../users-utils');

describe('Calculator plugin', () => {
	let user;

	const calculate = expression => {
		let result = '';
		const context = new Chat.CommandContext({ message: `/calc ${expression}`, user, connection: user.connections[0] });
		context.sendReply = reply => { result += reply; };
		context.parse();
		return result;
	};

	before(() => {
		user = makeUser('Calculator Tester');
	});

	after(() => {
		destroyUser(user);
	});

	it('should accept prefixed hexadecimal numbers ending in B', () => {
		assert(calculate('0x1b').includes('= 27'));
		assert(calculate('0xB + 1').includes('= 12'));
	});

	it('should still accept base suffixes', () => {
		assert(calculate('1bh').includes('= 27'));
		assert(calculate('101b').includes('= 5'));
		assert(calculate('17o').includes('= 15'));
	});

	it('should put the sign before the base prefix', () => {
		assert(calculate('0 - 255 in hex').includes('<strong>-0xFF</strong>'));
	});
});
