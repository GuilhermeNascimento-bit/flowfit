
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "academia": {
                  Row: {
                    "aviso_vencimento_dias": number,"criado_em": string,"id": string,"nome": string,"prazo_anamnese_dias": number,"validade_treino_dias": number,"versao_termo_atual": string,"versao_termo_biometria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aviso_vencimento_dias"?: number,"criado_em"?: string,"id"?: string,"nome": string,"prazo_anamnese_dias"?: number,"validade_treino_dias"?: number,"versao_termo_atual"?: string,"versao_termo_biometria"?: string
                  }
                  Update: {
                    "aviso_vencimento_dias"?: number,"criado_em"?: string,"id"?: string,"nome"?: string,"prazo_anamnese_dias"?: number,"validade_treino_dias"?: number,"versao_termo_atual"?: string,"versao_termo_biometria"?: string
                  }
                  Relationships: [
                    
                  ]
                },"acesso": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"criado_em": string,"data_hora": string,"id": string,"origem": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"criado_em"?: string,"data_hora": string,"id"?: string,"origem"?: string
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"criado_em"?: string,"data_hora"?: string,"id"?: string,"origem"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "acesso_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"aluno": {
                  Row: {
                    "academia_id": string,"atribuido_em": string | null,"cadastrado_por": string | null,"codigo_externo": string,"consentimento_em": string,"consentimento_versao": string,"criado_em": string,"email": string | null,"id": string,"nome": string,"personal_id": string | null,"status": Database["public"]['Enums']["status_aluno"],"telefone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"atribuido_em"?: string | null,"cadastrado_por"?: string | null,"codigo_externo": string,"consentimento_em": string,"consentimento_versao": string,"criado_em"?: string,"email"?: string | null,"id"?: string,"nome": string,"personal_id"?: string | null,"status"?: Database["public"]['Enums']["status_aluno"],"telefone"?: string | null
                  }
                  Update: {
                    "academia_id"?: string,"atribuido_em"?: string | null,"cadastrado_por"?: string | null,"codigo_externo"?: string,"consentimento_em"?: string,"consentimento_versao"?: string,"criado_em"?: string,"email"?: string | null,"id"?: string,"nome"?: string,"personal_id"?: string | null,"status"?: Database["public"]['Enums']["status_aluno"],"telefone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "aluno_academia_id_fkey"
      columns: ["academia_id"]
isOneToOne: false
      referencedRelation: "academia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aluno_cadastrado_por_fkey"
      columns: ["cadastrado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "aluno_personal_id_academia_id_fkey"
      columns: ["personal_id","academia_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"aluno_token": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"criado_em": string,"id": string,"revogado_em": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"criado_em"?: string,"id"?: string,"revogado_em"?: string | null,"token_hash": string
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"criado_em"?: string,"id"?: string,"revogado_em"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "aluno_token_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"anamnese": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"atualizado_em": string | null,"concluida_em": string | null,"concluida_por": string | null,"criado_em": string,"dados": Json | null,"id": string,"prazo_em": string,"pre_anamnese": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"atualizado_em"?: string | null,"concluida_em"?: string | null,"concluida_por"?: string | null,"criado_em"?: string,"dados"?: Json | null,"id"?: string,"prazo_em": string,"pre_anamnese"?: NonNullable<Json>
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"atualizado_em"?: string | null,"concluida_em"?: string | null,"concluida_por"?: string | null,"criado_em"?: string,"dados"?: Json | null,"id"?: string,"prazo_em"?: string,"pre_anamnese"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "anamnese_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "anamnese_concluida_por_fkey"
      columns: ["concluida_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"auditoria": {
                  Row: {
                    "academia_id": string,"acao": string,"criado_em": string,"detalhes": NonNullable<Json>,"entidade": string,"entidade_id": string,"id": number,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"acao": string,"criado_em"?: string,"detalhes"?: NonNullable<Json>,"entidade": string,"entidade_id": string,"id"?: never,"usuario_id"?: string | null
                  }
                  Update: {
                    "academia_id"?: string,"acao"?: string,"criado_em"?: string,"detalhes"?: NonNullable<Json>,"entidade"?: string,"entidade_id"?: string,"id"?: never,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "auditoria_academia_id_fkey"
      columns: ["academia_id"]
isOneToOne: false
      referencedRelation: "academia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "auditoria_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"biometria_facial": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"cadastrado_por": string,"consentimento_em": string,"consentimento_versao": string,"criado_em": string,"vetor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"cadastrado_por": string,"consentimento_em": string,"consentimento_versao": string,"criado_em"?: string,"vetor": string
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"cadastrado_por"?: string,"consentimento_em"?: string,"consentimento_versao"?: string,"criado_em"?: string,"vetor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "biometria_facial_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "biometria_facial_cadastrado_por_fkey"
      columns: ["cadastrado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"justificativa": {
                  Row: {
                    "academia_id": string,"acessos_no_periodo": number,"criado_em": string,"id": string,"motivo": Database["public"]['Enums']["motivo_justificativa"],"personal_id": string,"status": Database["public"]['Enums']["status_justificativa"],"texto": string | null,"treino_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"acessos_no_periodo"?: number,"criado_em"?: string,"id"?: string,"motivo": Database["public"]['Enums']["motivo_justificativa"],"personal_id": string,"status": Database["public"]['Enums']["status_justificativa"],"texto"?: string | null,"treino_id": string
                  }
                  Update: {
                    "academia_id"?: string,"acessos_no_periodo"?: number,"criado_em"?: string,"id"?: string,"motivo"?: Database["public"]['Enums']["motivo_justificativa"],"personal_id"?: string,"status"?: Database["public"]['Enums']["status_justificativa"],"texto"?: string | null,"treino_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "justificativa_personal_id_academia_id_fkey"
      columns: ["personal_id","academia_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "justificativa_treino_id_academia_id_fkey"
      columns: ["treino_id","academia_id"]
isOneToOne: false
      referencedRelation: "treino"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"liberacao_catraca": {
                  Row: {
                    "academia_id": string,"acesso_id": string | null,"aluno_id": string,"expira_em": string,"id": string,"operador_id": string,"passagem_em": string | null,"reconhecido_em": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"acesso_id"?: string | null,"aluno_id": string,"expira_em": string,"id"?: string,"operador_id": string,"passagem_em"?: string | null,"reconhecido_em": string,"status"?: string
                  }
                  Update: {
                    "academia_id"?: string,"acesso_id"?: string | null,"aluno_id"?: string,"expira_em"?: string,"id"?: string,"operador_id"?: string,"passagem_em"?: string | null,"reconhecido_em"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "liberacao_catraca_acesso_id_fkey"
      columns: ["acesso_id"]
isOneToOne: false
      referencedRelation: "acesso"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "liberacao_catraca_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "liberacao_catraca_operador_id_fkey"
      columns: ["operador_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"notificacao": {
                  Row: {
                    "academia_id": string,"chave_unica": string | null,"criado_em": string,"dados": NonNullable<Json>,"destinatario_aluno_id": string | null,"destinatario_usuario_id": string | null,"id": string,"lida_em": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"chave_unica"?: string | null,"criado_em"?: string,"dados"?: NonNullable<Json>,"destinatario_aluno_id"?: string | null,"destinatario_usuario_id"?: string | null,"id"?: string,"lida_em"?: string | null,"tipo": string
                  }
                  Update: {
                    "academia_id"?: string,"chave_unica"?: string | null,"criado_em"?: string,"dados"?: NonNullable<Json>,"destinatario_aluno_id"?: string | null,"destinatario_usuario_id"?: string | null,"id"?: string,"lida_em"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificacao_academia_id_fkey"
      columns: ["academia_id"]
isOneToOne: false
      referencedRelation: "academia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacao_destinatario_aluno_id_fkey"
      columns: ["destinatario_aluno_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificacao_destinatario_usuario_id_fkey"
      columns: ["destinatario_usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"pedido_ajuste": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"atendido_em": string | null,"criado_em": string,"id": string,"mensagem": string,"status": Database["public"]['Enums']["status_pedido_ajuste"],"treino_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"atendido_em"?: string | null,"criado_em"?: string,"id"?: string,"mensagem": string,"status"?: Database["public"]['Enums']["status_pedido_ajuste"],"treino_id": string
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"atendido_em"?: string | null,"criado_em"?: string,"id"?: string,"mensagem"?: string,"status"?: Database["public"]['Enums']["status_pedido_ajuste"],"treino_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedido_ajuste_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "pedido_ajuste_treino_id_academia_id_fkey"
      columns: ["treino_id","academia_id"]
isOneToOne: false
      referencedRelation: "treino"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"treino": {
                  Row: {
                    "academia_id": string,"aluno_id": string,"ativo": boolean,"atualizado_em": string | null,"conteudo": NonNullable<Json>,"criado_em": string,"encerrado_em": string | null,"id": string,"inicio_em": string,"personal_id": string,"vence_em": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"aluno_id": string,"ativo"?: boolean,"atualizado_em"?: string | null,"conteudo": NonNullable<Json>,"criado_em"?: string,"encerrado_em"?: string | null,"id"?: string,"inicio_em": string,"personal_id": string,"vence_em": string
                  }
                  Update: {
                    "academia_id"?: string,"aluno_id"?: string,"ativo"?: boolean,"atualizado_em"?: string | null,"conteudo"?: NonNullable<Json>,"criado_em"?: string,"encerrado_em"?: string | null,"id"?: string,"inicio_em"?: string,"personal_id"?: string,"vence_em"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "treino_aluno_id_academia_id_fkey"
      columns: ["aluno_id","academia_id"]
isOneToOne: false
      referencedRelation: "aluno"
      referencedColumns: ["id","academia_id"]
    },{
      foreignKeyName: "treino_personal_id_academia_id_fkey"
      columns: ["personal_id","academia_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id","academia_id"]
    }
                  ]
                },"usuario": {
                  Row: {
                    "academia_id": string,"ativo": boolean,"criado_em": string,"disponivel": boolean,"id": string,"nome": string,"perfil": Database["public"]['Enums']["perfil_usuario"],"ultima_atribuicao_em": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "academia_id": string,"ativo"?: boolean,"criado_em"?: string,"disponivel"?: boolean,"id": string,"nome": string,"perfil": Database["public"]['Enums']["perfil_usuario"],"ultima_atribuicao_em"?: string | null
                  }
                  Update: {
                    "academia_id"?: string,"ativo"?: boolean,"criado_em"?: string,"disponivel"?: boolean,"id"?: string,"nome"?: string,"perfil"?: Database["public"]['Enums']["perfil_usuario"],"ultima_atribuicao_em"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "usuario_academia_id_fkey"
      columns: ["academia_id"]
isOneToOne: false
      referencedRelation: "academia"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "_agora":
{ Args: { "p_agora": string }; Returns: string
                           },
"_aluno_do_responsavel":
{ Args: { "p_aluno": string,"p_eu": Omit<Database["public"]['Tables']["usuario"]['Row'], Database["public"]['Tables']["usuario"]['ComputedFields']>,"p_gerente_pode": boolean }; Returns: {
              "academia_id": string,
"atribuido_em": string | null,
"cadastrado_por": string | null,
"codigo_externo": string,
"consentimento_em": string,
"consentimento_versao": string,
"criado_em": string,
"email": string | null,
"id": string,
"nome": string,
"personal_id": string | null,
"status": Database["public"]['Enums']["status_aluno"],
"telefone": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "aluno"
        isOneToOne: true
        isSetofReturn: false
      } },
"_aluno_por_token":
{ Args: { "p_token": string }; Returns: {
              "academia_id": string,
"atribuido_em": string | null,
"cadastrado_por": string | null,
"codigo_externo": string,
"consentimento_em": string,
"consentimento_versao": string,
"criado_em": string,
"email": string | null,
"id": string,
"nome": string,
"personal_id": string | null,
"status": Database["public"]['Enums']["status_aluno"],
"telefone": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "aluno"
        isOneToOne: true
        isSetofReturn: false
      } },
"_auditar":
{ Args: { "p_academia": string,"p_acao": string,"p_detalhes"?: Json,"p_entidade": string,"p_entidade_id": string,"p_usuario": string }; Returns: undefined
                           },
"_campos":
{ Args: { "p": Json }; Returns: (string)[]
                           },
"_escolher_personal":
{ Args: { "p_academia": string,"p_excluir": string }; Returns: string
                           },
"_janela_reentrada":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"_ler_data_hora":
{ Args: { "p": string }; Returns: string
                           },
"_ler_vetor_face":
{ Args: { "p": Json }; Returns: string
                           },
"_limiar_face":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"_notificar_gerentes":
{ Args: { "p_academia": string,"p_agora"?: string,"p_chave"?: string,"p_dados": Json,"p_tipo": string }; Returns: number
                           },
"_prazo_passagem":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"_sem_permissao":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"_trocar_personal":
{ Args: { "p_agora": string,"p_aluno": Omit<Database["public"]['Tables']["aluno"]['Row'], Database["public"]['Tables']["aluno"]['ComputedFields']>,"p_motivo": string,"p_novo": string,"p_por": string }; Returns: undefined
                           },
"_usuario_atual":
{ Args: Record<PropertyKey, never>; Returns: {
              "academia_id": string,
"ativo": boolean,
"criado_em": string,
"disponivel": boolean,
"id": string,
"nome": string,
"perfil": Database["public"]['Enums']["perfil_usuario"],
"ultima_atribuicao_em": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "usuario"
        isOneToOne: true
        isSetofReturn: false
      } },
"atender_pedido_ajuste":
{ Args: { "p_agora"?: string,"p_pedido_id": string }; Returns: undefined
                           },
"cadastrar_aluno":
{ Args: { "p_aceitou_termo": boolean,"p_agora"?: string,"p_codigo_externo": string,"p_email": string,"p_nome": string,"p_pre_anamnese": Json,"p_telefone": string,"p_versao_termo": string }; Returns: string
                           },
"cadastrar_face":
{ Args: { "p_aceitou": boolean,"p_aluno_id": string,"p_consentimento_versao": string,"p_vetor": Json }; Returns: undefined
                           },
"confirmar_passagem":
{ Args: { "p_agora"?: string,"p_liberacao_id": string }; Returns: Json
                           },
"disponibilizar_personal":
{ Args: { "p_personal_id": string }; Returns: undefined
                           },
"gerar_avisos":
{ Args: { "p_agora"?: string }; Returns: number
                           },
"gerar_token_aluno":
{ Args: { "p_aluno_id": string }; Returns: string
                           },
"identificar_face":
{ Args: { "p_agora"?: string,"p_vetor": Json }; Returns: Json
                           },
"importar_acessos":
{ Args: { "p_linhas": Json }; Returns: Json
                           },
"indisponibilizar_personal":
{ Args: { "p_agora"?: string,"p_personal_id": string,"p_redistribuir": boolean }; Returns: number
                           },
"justificar_treino_vencido":
{ Args: { "p_agora"?: string,"p_motivo": Database["public"]['Enums']["motivo_justificativa"],"p_texto": string,"p_treino_id": string }; Returns: string
                           },
"ler_anamnese":
{ Args: { "p_agora"?: string,"p_aluno_id": string }; Returns: Json
                           },
"listar_auditoria":
{ Args: { "p_entidade"?: string,"p_limite"?: number }; Returns: {
              "acao": string,"aluno_id": string,"aluno_nome": string,"criado_em": string,"detalhes": Json,"entidade": string,"id": number,"usuario_nome": string
            }[]
                           },
"listar_faces":
{ Args: Record<PropertyKey, never>; Returns: {
              "aluno_id": string,"consentimento_em": string
            }[]
                           },
"listar_passagens":
{ Args: { "p_agora"?: string,"p_limite"?: number }; Returns: {
              "aluno_id": string,"aluno_nome": string,"codigo": string,"id": string,"passagem_em": string,"reconhecido_em": string,"situacao": string
            }[]
                           },
"meu_perfil":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["perfil_usuario"]
                           },
"minha_academia":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"notificar":
{ Args: { "p_academia": string,"p_agora"?: string,"p_aluno": string,"p_chave"?: string,"p_dados": Json,"p_tipo": string,"p_usuario": string }; Returns: boolean
                           },
"pedir_ajuste_por_token":
{ Args: { "p_mensagem": string,"p_token": string }; Returns: string
                           },
"pendencias_anamnese":
{ Args: { "p_agora"?: string }; Returns: {
              "aluno_id": string,"aluno_nome": string,"atrasada": boolean,"personal_id": string,"personal_nome": string,"prazo_em": string
            }[]
                           },
"reatribuir_aluno":
{ Args: { "p_agora"?: string,"p_aluno_id": string,"p_personal_id": string }; Returns: undefined
                           },
"redistribuir_alunos":
{ Args: { "p_agora"?: string,"p_personal_id": string }; Returns: number
                           },
"remover_face":
{ Args: { "p_aluno_id": string }; Returns: boolean
                           },
"revogar_token_aluno":
{ Args: { "p_aluno_id": string }; Returns: undefined
                           },
"salvar_anamnese":
{ Args: { "p_agora"?: string,"p_aluno_id": string,"p_concluir"?: boolean,"p_dados": Json }; Returns: undefined
                           },
"salvar_treino":
{ Args: { "p_agora"?: string,"p_aluno_id": string,"p_conteudo": Json,"p_modo": string }; Returns: string
                           },
"treino_por_token":
{ Args: { "p_token": string }; Returns: Json
                           },
"ultimos_acessos":
{ Args: Record<PropertyKey, never>; Returns: {
              "aluno_id": string,"criado_em": string,"ultimo_acesso": string
            }[]
                           }
          }
          Enums: {
            "motivo_justificativa": "nao_encontrei_aluno"|"aluno_afastado"|"outro","perfil_usuario": "recepcao"|"personal"|"gerente","status_aluno": "ativo"|"inativo","status_justificativa": "registrada"|"contestada","status_pedido_ajuste": "aberto"|"atendido"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "motivo_justificativa": ["nao_encontrei_aluno", "aluno_afastado", "outro"],"perfil_usuario": ["recepcao", "personal", "gerente"],"status_aluno": ["ativo", "inativo"],"status_justificativa": ["registrada", "contestada"],"status_pedido_ajuste": ["aberto", "atendido"]
          }
        }
} as const
