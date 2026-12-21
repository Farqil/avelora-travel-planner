import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { MailMessage, MailService } from '../src/mail/mail.service';
import {
  bearer,
  createTestApp,
  registerUser,
  resetDatabase,
  TestUser,
} from './helpers';

interface Member {
  id: string;
  userId: string | null;
  displayName: string;
  role: string;
  isGuest: boolean;
}

describe('Collaboration: invitations, guests and roles (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let sendMail: jest.SpyInstance<Promise<boolean>, [MailMessage]>;
  let owner: TestUser;
  let friend: TestUser;
  let stranger: TestUser;
  let tripId: string;

  const api = () => request(app.getHttpServer());

  /** post /trips/:tripid/invitations as `by`, without checking the status. */
  function invite(by: TestUser, body: Record<string, unknown>) {
    return api()
      .post(`/api/trips/${tripId}/invitations`)
      .set(...bearer(by.accessToken))
      .send(body);
  }

  function accept(user: TestUser, invitationId: string) {
    return api()
      .post(`/api/invitations/${invitationId}/accept`)
      .set(...bearer(user.accessToken));
  }

  function addGuest(by: TestUser, displayName: string) {
    return api()
      .post(`/api/trips/${tripId}/guests`)
      .set(...bearer(by.accessToken))
      .send({ displayName });
  }

  async function members(): Promise<Member[]> {
    const res = await api()
      .get(`/api/trips/${tripId}`)
      .set(...bearer(owner.accessToken))
      .expect(200);
    return res.body.members as Member[];
  }

  /** brings a user in the real way (invite + accept) and returns their member id */
  async function join(
    user: TestUser,
    role: 'EDITOR' | 'VIEWER',
  ): Promise<string> {
    const invitation = await invite(owner, { email: user.email, role }).expect(
      201,
    );
    await accept(user, invitation.body.id).expect(200);
    return (await members()).find((m) => m.userId === user.id)!.id;
  }

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    // the spy records what the real mail service sends
    sendMail = jest.spyOn(app.get(MailService), 'send');
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    owner = await registerUser(app, {
      email: 'owner@test.dev',
      name: 'Olivia Owner',
    });
    friend = await registerUser(app, {
      email: 'friend@test.dev',
      name: 'Fajar Friend',
    });
    stranger = await registerUser(app, {
      email: 'stranger@test.dev',
      name: 'Sam Stranger',
    });
    const trip = await api()
      .post('/api/trips')
      .set(...bearer(owner.accessToken))
      .send({ title: 'Bali Getaway' })
      .expect(201);
    tripId = trip.body.id;
    sendMail.mockClear();
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    await app.close();
  });

  describe('POST /api/trips/:tripId/invitations', () => {
    it('invites by email and emails the invitee (201)', async () => {
      const res = await invite(owner, {
        email: '  Friend@Test.dev ',
        role: 'EDITOR',
      }).expect(201);

      expect(res.body).toMatchObject({
        tripId,
        email: 'friend@test.dev',
        role: 'EDITOR',
        status: 'PENDING',
        guestMemberId: null,
        invitedBy: { id: owner.id, name: 'Olivia Owner' },
      });
      expect(res.body.invitedBy.passwordHash).toBeUndefined();

      expect(sendMail).toHaveBeenCalledTimes(1);
      const mail = sendMail.mock.calls[0][0];
      expect(mail.to).toBe('friend@test.dev');
      expect(mail.subject).toContain('Bali Getaway');
      expect(mail.text).toContain('as Editor');
      expect(mail.text).toContain('http://localhost:5173/invitations');
    });

    it('can invite an email that has no account yet (201)', async () => {
      await invite(owner, {
        email: 'nobody-yet@test.dev',
        role: 'VIEWER',
      }).expect(201);
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'nobody-yet@test.dev' }),
      );
    });

    it.each([
      ['an invalid email', { email: 'not-an-email', role: 'EDITOR' }],
      ['a missing role', { email: 'friend@test.dev' }],
      ['the OWNER role', { email: 'friend@test.dev', role: 'OWNER' }],
      [
        'a guest id that is not a UUID',
        { email: 'friend@test.dev', role: 'EDITOR', guestMemberId: '123' },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      await invite(owner, body).expect(400);
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('needs authentication (401)', async () => {
      await api()
        .post(`/api/trips/${tripId}/invitations`)
        .send({ email: 'friend@test.dev', role: 'EDITOR' })
        .expect(401);
    });

    it('is forbidden for viewers and for non-members (403)', async () => {
      await join(friend, 'VIEWER');
      await invite(friend, {
        email: 'someone@test.dev',
        role: 'VIEWER',
      }).expect(403);
      await invite(stranger, {
        email: 'someone@test.dev',
        role: 'VIEWER',
      }).expect(403);
    });

    it('lets an editor invite (201)', async () => {
      await join(friend, 'EDITOR');
      await invite(friend, {
        email: 'stranger@test.dev',
        role: 'VIEWER',
      }).expect(201);
    });

    it('refuses someone who is already a member (409)', async () => {
      const res = await invite(owner, {
        email: 'owner@test.dev',
        role: 'EDITOR',
      }).expect(409);
      expect(res.body.message).toBe('owner@test.dev is already on this trip');
    });

    it('refuses a second open invitation for the same email (409)', async () => {
      await invite(owner, { email: 'friend@test.dev', role: 'EDITOR' }).expect(
        201,
      );
      const res = await invite(owner, {
        email: 'FRIEND@test.dev',
        role: 'VIEWER',
      }).expect(409);
      expect(res.body.message).toContain('already has an open invitation');
    });

    it('allows a new invitation after the old one was declined (201)', async () => {
      const first = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);
      await api()
        .post(`/api/invitations/${first.body.id}/decline`)
        .set(...bearer(friend.accessToken))
        .expect(200);
      await invite(owner, { email: 'friend@test.dev', role: 'VIEWER' }).expect(
        201,
      );
    });

    it('returns 404 for a guest that is not in this trip', async () => {
      const otherTrip = await api()
        .post('/api/trips')
        .set(...bearer(stranger.accessToken))
        .send({ title: 'Other trip' })
        .expect(201);
      const otherGuest = await api()
        .post(`/api/trips/${otherTrip.body.id}/guests`)
        .set(...bearer(stranger.accessToken))
        .send({ displayName: 'Not yours' })
        .expect(201);

      await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
        guestMemberId: otherGuest.body.id,
      }).expect(404);
    });

    it('refuses to claim a member who already has an account (400)', async () => {
      const ownerMember = (await members())[0];
      const res = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
        guestMemberId: ownerMember.id,
      }).expect(400);
      expect(res.body.message).toBe('Olivia Owner already has an account');
    });

    it('refuses a second open invitation for the same guest (409)', async () => {
      const guest = await addGuest(owner, 'Budi').expect(201);
      await invite(owner, {
        email: 'budi@test.dev',
        role: 'VIEWER',
        guestMemberId: guest.body.id,
      }).expect(201);
      await invite(owner, {
        email: 'budi2@test.dev',
        role: 'VIEWER',
        guestMemberId: guest.body.id,
      }).expect(409);
    });
  });

  describe('GET and DELETE /api/trips/:tripId/invitations', () => {
    it('lists the open invitations of the trip, newest first', async () => {
      await invite(owner, { email: 'a@test.dev', role: 'VIEWER' }).expect(201);
      await invite(owner, { email: 'b@test.dev', role: 'EDITOR' }).expect(201);

      const res = await api()
        .get(`/api/trips/${tripId}/invitations`)
        .set(...bearer(owner.accessToken))
        .expect(200);
      expect(res.body.map((i: { email: string }) => i.email)).toEqual([
        'b@test.dev',
        'a@test.dev',
      ]);
    });

    it('hides the list from viewers (403)', async () => {
      await join(friend, 'VIEWER');
      await api()
        .get(`/api/trips/${tripId}/invitations`)
        .set(...bearer(friend.accessToken))
        .expect(403);
    });

    it('cancels an open invitation, which the invitee then no longer sees (200)', async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);

      await api()
        .delete(`/api/trips/${tripId}/invitations/${invitation.body.id}`)
        .set(...bearer(owner.accessToken))
        .expect(200, { message: 'Invitation cancelled' });

      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(friend.accessToken))
        .expect(200);
      expect(mine.body).toEqual([]);
      await accept(friend, invitation.body.id).expect(409);
    });

    it('returns 404 for an unknown invitation and 400 for a malformed id', async () => {
      await api()
        .delete(
          `/api/trips/${tripId}/invitations/00000000-0000-4000-8000-000000000000`,
        )
        .set(...bearer(owner.accessToken))
        .expect(404);
      await api()
        .delete(`/api/trips/${tripId}/invitations/abc`)
        .set(...bearer(owner.accessToken))
        .expect(400);
    });
  });

  describe('GET /api/invitations and answering', () => {
    it("shows my open invitations with the trip and the inviter's name", async () => {
      await invite(owner, { email: 'friend@test.dev', role: 'EDITOR' }).expect(
        201,
      );

      const res = await api()
        .get('/api/invitations')
        .set(...bearer(friend.accessToken))
        .expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject({
        role: 'EDITOR',
        trip: { id: tripId, title: 'Bali Getaway' },
        invitedBy: { name: 'Olivia Owner' },
      });

      const others = await api()
        .get('/api/invitations')
        .set(...bearer(stranger.accessToken))
        .expect(200);
      expect(others.body).toEqual([]);
    });

    it('needs authentication (401)', async () => {
      await api().get('/api/invitations').expect(401);
    });

    it('accepting makes me a member with the invited role and emails the inviter (200)', async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);
      sendMail.mockClear();

      const res = await accept(friend, invitation.body.id).expect(200);
      expect(res.body).toEqual({ message: 'Invitation accepted', tripId });

      const trip = await api()
        .get(`/api/trips/${tripId}`)
        .set(...bearer(friend.accessToken))
        .expect(200);
      expect(trip.body.myRole).toBe('EDITOR');
      expect(trip.body.members).toHaveLength(2);
      expect(trip.body.members[1]).toMatchObject({
        userId: friend.id,
        displayName: 'Fajar Friend',
        isGuest: false,
      });

      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'owner@test.dev',
          subject: 'Fajar Friend joined "Bali Getaway"',
        }),
      );

      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(friend.accessToken));
      expect(mine.body).toEqual([]);
    });

    it('cannot accept the same invitation twice (409)', async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);
      await accept(friend, invitation.body.id).expect(200);
      const res = await accept(friend, invitation.body.id).expect(409);
      expect(res.body.message).toBe('This invitation was already accepted');
    });

    it("cannot answer someone else's invitation (404)", async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);
      await accept(stranger, invitation.body.id).expect(404);
      await api()
        .post(`/api/invitations/${invitation.body.id}/decline`)
        .set(...bearer(stranger.accessToken))
        .expect(404);
    });

    it('does not create a duplicate membership (409)', async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);
      // friend got in some other way in the meantime.
      await dataSource.query(
        `INSERT INTO trip_members ("tripId", "userId", "displayName", role) VALUES ($1, $2, $3, 'VIEWER')`,
        [tripId, friend.id, friend.name],
      );

      const res = await accept(friend, invitation.body.id).expect(409);
      expect(res.body.message).toBe('You are already a member of this trip');
      // the transaction rolled back: the invitation is still open.
      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(friend.accessToken));
      expect(mine.body).toHaveLength(1);
    });

    it('declining leaves me outside the trip (200)', async () => {
      const invitation = await invite(owner, {
        email: 'friend@test.dev',
        role: 'EDITOR',
      }).expect(201);

      await api()
        .post(`/api/invitations/${invitation.body.id}/decline`)
        .set(...bearer(friend.accessToken))
        .expect(200, { message: 'Invitation declined' });

      await api()
        .get(`/api/trips/${tripId}`)
        .set(...bearer(friend.accessToken))
        .expect(403);
      await accept(friend, invitation.body.id).expect(409);
    });

    it('full flow: invite an email, the person signs up later, sees the invitation and joins', async () => {
      await invite(owner, { email: 'later@test.dev', role: 'VIEWER' }).expect(
        201,
      );

      const newcomer = await registerUser(app, {
        email: 'later@test.dev',
        name: 'Lala Later',
      });
      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(newcomer.accessToken))
        .expect(200);
      expect(mine.body).toHaveLength(1);

      await accept(newcomer, mine.body[0].id).expect(200);
      const list = await api()
        .get('/api/trips')
        .set(...bearer(newcomer.accessToken))
        .expect(200);
      expect(list.body.data).toEqual([
        expect.objectContaining({
          id: tripId,
          myRole: 'VIEWER',
          memberCount: 2,
        }),
      ]);
    });
  });

  describe('Guests and linking a guest to an account', () => {
    it('adds a guest without an account (201)', async () => {
      const res = await addGuest(owner, '  Budi Santoso  ').expect(201);
      expect(res.body).toMatchObject({
        tripId,
        displayName: 'Budi Santoso',
        userId: null,
        isGuest: true,
      });
      expect(await members()).toHaveLength(2);
    });

    it('rejects an empty name (400) and viewers (403)', async () => {
      await addGuest(owner, '   ').expect(400);
      await join(friend, 'VIEWER');
      await addGuest(friend, 'Budi').expect(403);
    });

    it('links the guest to the new account without creating a second member', async () => {
      const guest = await addGuest(owner, 'Budi').expect(201);
      await invite(owner, {
        email: 'budi@test.dev',
        role: 'EDITOR',
        guestMemberId: guest.body.id,
      }).expect(201);
      expect(sendMail.mock.calls[0][0].text).toContain(
        'already on this trip as the guest "Budi"',
      );

      // budi signs up afterwards and accepts.
      const budi = await registerUser(app, {
        email: 'budi@test.dev',
        name: 'Budi Santoso',
      });
      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(budi.accessToken))
        .expect(200);
      expect(mine.body[0].guestMember).toMatchObject({
        id: guest.body.id,
        displayName: 'Budi',
      });
      await accept(budi, mine.body[0].id).expect(200);

      const after = await members();
      expect(after).toHaveLength(2); // owner + Budi, no duplicate
      expect(after.find((m) => m.id === guest.body.id)).toMatchObject({
        userId: budi.id,
        displayName: 'Budi Santoso',
        role: 'EDITOR',
        isGuest: false,
      });
    });

    it('removing the guest also removes their open invitation', async () => {
      const guest = await addGuest(owner, 'Budi').expect(201);
      await invite(owner, {
        email: 'friend@test.dev',
        role: 'VIEWER',
        guestMemberId: guest.body.id,
      }).expect(201);

      await api()
        .delete(`/api/trips/${tripId}/members/${guest.body.id}`)
        .set(...bearer(owner.accessToken))
        .expect(200);

      const mine = await api()
        .get('/api/invitations')
        .set(...bearer(friend.accessToken));
      expect(mine.body).toEqual([]);
    });
  });

  describe('PATCH /api/trips/:tripId/members/:memberId (roles)', () => {
    const changeRole = (by: TestUser, memberId: string, role: string) =>
      api()
        .patch(`/api/trips/${tripId}/members/${memberId}`)
        .set(...bearer(by.accessToken))
        .send({ role });

    it("lets the owner change a member's role and emails the member (200)", async () => {
      const friendId = await join(friend, 'EDITOR');
      sendMail.mockClear();

      const res = await changeRole(owner, friendId, 'VIEWER').expect(200);
      expect(res.body).toMatchObject({ id: friendId, role: 'VIEWER' });
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'friend@test.dev',
          subject: 'You are now Viewer of "Bali Getaway"',
        }),
      );

      // the new role applies straight away.
      await api()
        .patch(`/api/trips/${tripId}`)
        .set(...bearer(friend.accessToken))
        .send({ title: 'Changed' })
        .expect(403);
    });

    it('does nothing and sends no email when the role is the same', async () => {
      const friendId = await join(friend, 'VIEWER');
      sendMail.mockClear();
      await changeRole(owner, friendId, 'VIEWER').expect(200);
      expect(sendMail).not.toHaveBeenCalled();
    });

    it('is owner-only (403)', async () => {
      const friendId = await join(friend, 'EDITOR');
      await changeRole(friend, friendId, 'VIEWER').expect(403);
    });

    it("refuses to change the owner's role or a guest's role (400)", async () => {
      const ownerId = (await members())[0].id;
      await changeRole(owner, ownerId, 'VIEWER').expect(400);

      const guest = await addGuest(owner, 'Budi').expect(201);
      await changeRole(owner, guest.body.id, 'EDITOR').expect(400);
    });

    it('rejects the OWNER role (400) and unknown members (404)', async () => {
      const friendId = await join(friend, 'EDITOR');
      await changeRole(owner, friendId, 'OWNER').expect(400);
      await changeRole(
        owner,
        '00000000-0000-4000-8000-000000000000',
        'VIEWER',
      ).expect(404);
    });
  });

  describe('DELETE /api/trips/:tripId/members/:memberId', () => {
    const removeMember = (by: TestUser, memberId: string) =>
      api()
        .delete(`/api/trips/${tripId}/members/${memberId}`)
        .set(...bearer(by.accessToken));

    it('lets the owner remove a member, who then loses access (200)', async () => {
      const friendId = await join(friend, 'EDITOR');
      await removeMember(owner, friendId).expect(200, {
        message: 'Member removed',
      });
      await api()
        .get(`/api/trips/${tripId}`)
        .set(...bearer(friend.accessToken))
        .expect(403);
    });

    it('lets an editor remove a guest but not a registered member', async () => {
      await join(friend, 'EDITOR');
      const strangerId = await join(stranger, 'VIEWER');
      const guest = await addGuest(owner, 'Budi').expect(201);

      await removeMember(friend, guest.body.id).expect(200);
      const res = await removeMember(friend, strangerId).expect(403);
      expect(res.body.message).toBe('Editors can only remove guests');
    });

    it('does not let a viewer remove others (403), but lets them leave (200)', async () => {
      const friendId = await join(friend, 'VIEWER');
      const guest = await addGuest(owner, 'Budi').expect(201);

      const res = await removeMember(friend, guest.body.id).expect(403);
      expect(res.body.message).toBe('Only the owner can remove members');

      await removeMember(friend, friendId).expect(200);
      const list = await api()
        .get('/api/trips')
        .set(...bearer(friend.accessToken));
      expect(list.body.data).toEqual([]);
    });

    it('never removes the owner (400)', async () => {
      const ownerId = (await members())[0].id;
      await removeMember(owner, ownerId).expect(400);
    });

    it('returns 404 for a member of another trip', async () => {
      const otherTrip = await api()
        .post('/api/trips')
        .set(...bearer(stranger.accessToken))
        .send({ title: 'Other trip' })
        .expect(201);
      const otherOwnerId = otherTrip.body.members[0].id as string;
      await removeMember(owner, otherOwnerId).expect(404);
    });
  });
});
