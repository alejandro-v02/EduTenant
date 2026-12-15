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
import { CursoOrmEntity } from '../../../cursos/infraestructura/persistencia/curso.orm-entity';
import { InstitucionOrmEntity } from '../../../instituciones/infraestructura/persistencia/institucion.orm-entity';
import { UsuarioOrmEntity } from '../../../usuarios/infraestructura/persistencia/usuario.orm-entity';

@Entity('matriculas')
@Index(['institucionId', 'cursoId', 'estudianteId'], { unique: true })
export class MatriculaOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId: string;

  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId: string;

  @Column({ name: 'estudiante_id', type: 'uuid' })
  estudianteId: string;

  @CreateDateColumn({ name: 'fecha_matricula' })
  fechaMatricula: Date;

  @ManyToOne(() => InstitucionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'institucion_id' })
  institucion?: Relation<InstitucionOrmEntity>;

  @ManyToOne(() => CursoOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'curso_id' })
  curso?: Relation<CursoOrmEntity>;

  @ManyToOne(() => UsuarioOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante?: Relation<UsuarioOrmEntity>;
}
