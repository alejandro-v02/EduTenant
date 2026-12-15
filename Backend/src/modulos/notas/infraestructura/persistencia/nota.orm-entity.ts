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

@Entity('notas')
@Index(['institucionId', 'cursoId', 'estudianteId'])
export class NotaOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId: string;

  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId: string;

  @Column({ name: 'estudiante_id', type: 'uuid' })
  estudianteId: string;

  @Column({
    type: 'decimal',
    precision: 4,
    scale: 2,
    transformer: {
      to: (valor: number) => valor,
      from: (valor: string) => parseFloat(valor),
    },
  })
  valor: number;

  @Column()
  descripcion: string;

  @Column({ type: 'date' })
  fecha: string;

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
