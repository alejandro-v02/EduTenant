import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { InstitucionOrmEntity } from '../../../instituciones/infraestructura/persistencia/institucion.orm-entity';
import { UsuarioOrmEntity } from '../../../usuarios/infraestructura/persistencia/usuario.orm-entity';

@Entity('cursos')
@Index(['institucionId'])
export class CursoOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId: string;

  @Column()
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'profesor_id', type: 'uuid', nullable: true })
  profesorId: string | null;

  @CreateDateColumn({ name: 'creado_en' })
  creadoEn: Date;

  @ManyToOne(() => InstitucionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'institucion_id' })
  institucion?: Relation<InstitucionOrmEntity>;

  @ManyToOne(() => UsuarioOrmEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'profesor_id' })
  profesor?: Relation<UsuarioOrmEntity>;
}
