import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core';
export const coopRooms=sqliteTable('coop_rooms',{
 code:text('code').primaryKey(),hostToken:text('host_token').notNull(),guestToken:text('guest_token'),
 hostState:text('host_state').notNull().default('{}'),guestState:text('guest_state').notNull().default('{}'),guestActions:text('guest_actions').notNull().default('[]'),
 hostSeq:integer('host_seq').notNull().default(0),guestSeq:integer('guest_seq').notNull().default(0),ack:integer('ack').notNull().default(0),
 hostSeen:integer('host_seen').notNull(),guestSeen:integer('guest_seen').notNull().default(0),expires:integer('expires').notNull()
});
