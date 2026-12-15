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

@Entity('materiales')
@Index(['institucionId', 'cursoId'])
export class MaterialOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'institucion_id', type: 'uuid' })
  institucionId: string;

  @Column({ name: 'curso_id', type: 'uuid' })
  cursoId: string;

  @Column()
  titulo: string;

  @Column({ name: 'archivo_url' })
  archivoUrl: string;

  @Column({ name: 'publicado_por', type: 'uuid' })
  publicadoPor: string;

  @CreateDateColumn({ name: 'fecha' })
  fecha: Date;

  @ManyToOne(() => InstitucionOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'institucion_id' })
  institucion?: Relation<InstitucionOrmEntity>;

  @ManyToOne(() => CursoOrmEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'curso_id' })
  curso?: Relation<CursoOrmEntity>;

  @ManyToOne(() => UsuarioOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'publicado_por' })
  autor?: Relation<UsuarioOrmEntity>;
}
