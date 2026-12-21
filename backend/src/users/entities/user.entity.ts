import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** a registered account */
@Entity('users')
export class User {
  // random uuid: the user id, separate from the email (ar-04)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // always stored lower-case
  @Column({ unique: true })
  email: string;

  // bcrypt hash: never selected unless asked for, never sent in json
  @Exclude()
  @Column({ select: false })
  passwordHash: string;

  @Column({ length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  homeCity: string | null;

  @Column({ type: 'varchar', nullable: true })
  avatarUrl: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
