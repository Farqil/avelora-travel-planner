import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/types';
import { IMAGE_TYPES, MB, publicPath, uploadOptions } from '../common/upload/upload.options';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** GET /api/users/me — the logged-in user's profile. */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.usersService.findById(user.id);
  }

  /** PATCH /api/users/me — edit name, phone, home city. */
  @Patch('me')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  /** POST /api/users/me/avatar — multipart field "file": JPG/PNG/WEBP up to 2 MB. */
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', uploadOptions('avatars', IMAGE_TYPES, 2 * MB)))
  uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Send the image in the "file" field');
    return this.usersService.setAvatar(user.id, publicPath('avatars', file));
  }
}
