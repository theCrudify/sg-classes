import type { ClassStatus } from '../../core/codes.generated.js';
import { Money } from '../../domain/Money.js';
import { SeatPolicy } from '../../domain/SeatPolicy.js';
import type { ClassRow } from './class.repository.js';
import type { AdminClassDto, CatalogClassDto, TutorClassDto } from './class.dto.js';

export function toAdminClassDto(r: ClassRow): AdminClassDto {
  const studentRate = Number(r.student_rate);
  const tutorRate = Number(r.tutor_rate);
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    tutorId: r.tutor_id,
    tutorName: r.tutor_name,
    capacity: r.capacity,
    packageHours: r.package_hours,
    status: r.status as ClassStatus, // foreign key to class_statuses
    studentRate,
    tutorRate,
    packagePrice: Money.of(studentRate).times(r.package_hours).rupiah,
    seatsTaken: r.seats_taken,
    seatsLeft: SeatPolicy.seatsLeft(r.capacity, r.seats_taken),
    breakEvenSeats: SeatPolicy.breakEvenSeats(studentRate, tutorRate),
    createdAt: r.created_at.toISOString(),
  };
}

export function toCatalogDto(r: ClassRow): Omit<CatalogClassDto, 'packages'> {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    tutorName: r.tutor_name,
    packageHours: r.package_hours,
    packagePrice: Money.of(r.student_rate).times(r.package_hours).rupiah,
    seatsLeft: SeatPolicy.seatsLeft(r.capacity, r.seats_taken),
  };
}

export function toTutorClassDto(r: ClassRow): TutorClassDto {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    capacity: r.capacity,
    packageHours: r.package_hours,
    status: r.status as ClassStatus,
    tutorRate: Number(r.tutor_rate),
    seatsTaken: r.seats_taken,
  };
}
