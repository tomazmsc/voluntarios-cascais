export type Tipo = 'voluntario' | 'head' | 'admin'

export interface Profile {
  id: string
  email: string
  nome: string
  total_pontos: number
  tipo: Tipo
  criado_em: string
}

export interface Evento {
  id: string
  titulo: string
  data: string
  local: string
  descricao: string
  estado: 'aberto' | 'fechado'
  criado_em: string
  total_vagas?: number
  vagas_ocupadas?: number
}

export interface Tarefa {
  id: string
  evento_id: string
  titulo: string
  descricao: string
  vagas: number
  pontos: number
  criado_em: string
  vagas_restantes?: number
}

export type EstadoInscricao =
  | 'inscrito'
  | 'pendente_aprovacao'
  | 'suplente'
  | 'presenca_confirmada'
  | 'cancelado'

export interface Inscricao {
  id: string
  voluntario_id: string
  evento_id: string
  tarefa_id: string | null
  estado: EstadoInscricao
  pontos_atribuidos: number
  criado_em: string
  tarefa?: Tarefa | null
  evento?: Evento
  voluntario?: Profile
}

export interface Premio {
  id: string
  titulo: string
  descricao: string
  custo_pontos: number
  stock: number
  imagem_url: string | null
  ativo: boolean
}

export type EstadoResgate = 'pedido' | 'aprovado' | 'levantado' | 'rejeitado'

export interface Resgate {
  id: string
  voluntario_id: string
  premio_id: string
  estado: EstadoResgate
  codigo_voucher: string | null
  criado_em: string
  premio?: Premio
  voluntario?: Profile
}

export interface Notificacao {
  id: string
  voluntario_id: string
  tipo: string
  mensagem: string
  lida: boolean
  agendada_para: string | null
  criado_em: string
}

export interface Alerta {
  id: string
  autor_id: string
  mensagem: string
  criado_em: string
  autor_nome?: string
}

export interface AlertaLeitura {
  id: string
  alerta_id: string
  voluntario_id: string
  lida: boolean
  lida_em: string | null
  voluntario?: Profile
}
