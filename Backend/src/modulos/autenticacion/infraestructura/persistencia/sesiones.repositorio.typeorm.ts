import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Repository } from 'typeorm';
import { DatosNuevaSesion, Sesion, SesionRepositorio } from '../../dominio/sesion.repositorio';
import { SesionOrmEntity } from './sesion.orm-entity';

@Injectable()
export class SesionesRepositorioTypeOrm implements SesionRepositorio {
  constructor(
    @InjectRepository(SesionOrmEntity)
    private readonly repositorio: Repository<SesionOrmEntity>,
  ) {}

  async crear(datos: DatosNuevaSesion): Promise<void> {
    await this.repositorio.save(this.repositorio.create(datos));
  }

  buscarPorHash(tokenHash: string): Promise<Sesion | null> {
    return this.repositorio.findOne({ where: { tokenHash } });
  }

  async marcarReemplazada(id: string, cuando: Date): Promise<void> {
    await this.repositorio.update({ id, reemplazadaEn: IsNull() }, { reemplazadaEn: cuando });
  }

  async revocar(id: string, cuando: Date): Promise<void> {
    await this.repositorio.update({ id }, { revocadaEn: cuando });
  }

  async revocarTodas(usuarioId: string, cuando: Date): Promise<void> {
    await this.repositorio.update({ usuarioId, revocadaEn: IsNull() }, { revocadaEn: cuando });
  }

  async eliminarVencidas(usuarioId: string, ahora: Date): Promise<void> {
    await this.repositorio.delete({ usuarioId, expiraEn: LessThan(ahora) });
  }
}
