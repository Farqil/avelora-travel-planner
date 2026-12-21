import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { deleteUpload } from '../common/upload/upload.options';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { TripMember } from '../trips/entities/trip-member.entity';
import { User } from './entities/user.entity';

// reads and updates user accounts
@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  // on start, fixes trip names saved before names followed the profile
  async onModuleInit(): Promise<void> {
    await this.users.query(
      `UPDATE trip_members m SET "displayName" = u.name FROM users u
       WHERE m."userId" = u.id AND m."displayName" <> u.name`,
    );
  }

  // one user, or 404
  async findById(id: string): Promise<User> {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // looks a user up by email (case-insensitive)
  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email: email.toLowerCase() });
  }

  // like findByEmail but with the password hash: for login only
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  // creates a user and reads it back without the password hash
  async create(data: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<User> {
    const saved = await this.users.save(
      this.users.create({ ...data, email: data.email.toLowerCase() }),
    );
    return this.findById(saved.id);
  }

  // changes name, phone or home city
  async updateProfile(id: string, dto: UpdateProfileDto): Promise<User> {
    const user = await this.findById(id);
    Object.assign(user, dto);
    const saved = await this.users.save(user);
    // the name shown in every trip follows the profile
    if (dto.name) {
      await this.users.manager.update(
        TripMember,
        { userId: id },
        { displayName: dto.name },
      );
    }
    return saved;
  }

  // stores a new avatar and deletes the old file
  async setAvatar(id: string, avatarUrl: string): Promise<User> {
    const user = await this.findById(id);
    const previous = user.avatarUrl;
    user.avatarUrl = avatarUrl;
    const saved = await this.users.save(user);
    await deleteUpload(previous);
    return saved;
  }
}
