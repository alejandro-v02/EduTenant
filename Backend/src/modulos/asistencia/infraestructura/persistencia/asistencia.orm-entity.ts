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
import { EstadoAsistencia } from '../../../../compartido/tipos/estado-asistencia.enum';
import { CursoOrmEntity } from '../../../cursos/infraestructura/persistencia/curso.orm-entity';
import { InstitucionOrmEntity } from '../../../instituciones/infraestructura/persistencia/institucion.orm-entity';
import { UsuarioOrmEntity } from '../../../usuarios/infraestructura/persistencia/usuario.orm-entity';

@Entity('asistencias')
@Index(['institucionId', 'cursoId', 'estudianteId', 'fecha'], { unique: true })
export class AsistenciaOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId: string;

  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId: string;

  @Column({ name: 'estudiante_id', type: 'uuid' })
  estudianteId: string;

  @Column({ type: 'date' })
  fecha: string;

  @Column({ type: 'enum', enum: EstadoAsistencia })
  estado: EstadoAsistencia;

  @CreateDateColumn({ name: 'creado_en' })
  creadoEn: Date;

  @ManyToOne(() => InstitucionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'institucion_id' })
  institucion?: Relation<InstitucionOrmEntity>;

  @ManyToOne(() => CursoOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'curso_id' })
  curso?: Relation<CursoOrmEntity>;

  @ManyToOne(() => UsuarioOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante?: Relation<UsuarioOrmEntity>;
}
