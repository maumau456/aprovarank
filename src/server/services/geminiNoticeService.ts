import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { z } from 'zod';
import type { StructuredNoticeExtraction } from '../../types/domain.ts';
import { summarizeExtractionConfidence } from '../../domain/rules.ts';

export const GEMINI_NOTICE_MODEL = 'gemini-4-hydrogen';

const makeFieldSchema = <T extends z.ZodTypeAny>(valueSchema: T) =>
  z.object({
    value: valueSchema,
    sourcePage: z.number().int().positive().nullable().default(null),
    evidenceExcerpt: z.string().default(''),
    confidence: z.number().min(0).max(1),
    noticeVersion: z.number().int().positive(),
  });

export const structuredNoticeExtractionSchema = z.object({
  organization: makeFieldSchema(z.string()),
  examBoard: makeFieldSchema(z.string()),
  examTitle: makeFieldSchema(z.string()),
  noticeNumber: makeFieldSchema(z.string()),
  sphere: makeFieldSchema(z.string()),
  registrationPeriod: makeFieldSchema(z.string()),
  examDate: makeFieldSchema(z.string()),
  positions: z
    .array(
      z.object({
        title: makeFieldSchema(z.string()),
        educationLevel: makeFieldSchema(z.string()),
        vacancies: makeFieldSchema(z.number()),
        salaryBrl: makeFieldSchema(z.string()),
        requirements: makeFieldSchema(z.array(z.string())),
      }),
    )
    .default([]),
  subjects: z
    .array(
      z.object({
        name: makeFieldSchema(z.string()),
        questionCount: makeFieldSchema(z.number()),
        weight: makeFieldSchema(z.number()),
      }),
    )
    .default([]),
  evaluationRules: makeFieldSchema(z.array(z.string())),
  eliminationCriteria: makeFieldSchema(z.array(z.string())),
  tiebreakerCriteria: makeFieldSchema(z.array(z.string())),
  stages: z
    .array(
      z.object({
        name: makeFieldSchema(z.string()),
        character: makeFieldSchema(z.string()),
        scheduledDate: makeFieldSchema(z.string()),
      }),
    )
    .default([]),
  schedule: z
    .array(
      z.object({
        event: makeFieldSchema(z.string()),
        date: makeFieldSchema(z.string()),
      }),
    )
    .default([]),
});

const geminiField = (valueSchema: Schema, description: string): Schema => ({
  type: Type.OBJECT,
  description,
  properties: {
    value: valueSchema,
    sourcePage: { type: Type.INTEGER, nullable: true, description: 'Número da página de origem no edital, ou null se ausente.' },
    evidenceExcerpt: { type: Type.STRING, description: 'Trecho literal curto que comprova o valor extraído.' },
    confidence: { type: Type.NUMBER, description: 'Grau de confiança entre 0.0 e 1.0.' },
    noticeVersion: { type: Type.INTEGER, description: 'Versão numérica do edital analisado.' },
  },
  required: ['value', 'sourcePage', 'evidenceExcerpt', 'confidence', 'noticeVersion'],
});

const geminiResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    organization: geminiField({ type: Type.STRING }, 'Nome completo e sigla do órgão público.'),
    examBoard: geminiField({ type: Type.STRING }, 'Nome e sigla da banca organizadora.'),
    examTitle: geminiField({ type: Type.STRING }, 'Título descritivo do concurso.'),
    noticeNumber: geminiField({ type: Type.STRING }, 'Número oficial do edital ou retificação.'),
    sphere: geminiField({ type: Type.STRING }, 'Esfera: federal, estadual ou municipal.'),
    registrationPeriod: geminiField({ type: Type.STRING }, 'Período de inscrições encontrado.'),
    examDate: geminiField({ type: Type.STRING }, 'Data prevista ou oficial da prova objetiva.'),
    positions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: geminiField({ type: Type.STRING }, 'Nome do cargo.'),
          educationLevel: geminiField({ type: Type.STRING }, 'Escolaridade: fundamental, medio, tecnico, superior ou pos_graduacao.'),
          vacancies: geminiField({ type: Type.NUMBER }, 'Quantidade total de vagas do cargo.'),
          salaryBrl: geminiField({ type: Type.STRING }, 'Remuneração inicial em reais (BRL).'),
          requirements: geminiField({ type: Type.ARRAY, items: { type: Type.STRING } }, 'Lista de requisitos do cargo.'),
        },
        required: ['title', 'educationLevel', 'vacancies', 'salaryBrl', 'requirements'],
      },
    },
    subjects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: geminiField({ type: Type.STRING }, 'Nome da disciplina.'),
          questionCount: geminiField({ type: Type.NUMBER }, 'Quantidade de questões.'),
          weight: geminiField({ type: Type.NUMBER }, 'Peso da disciplina.'),
        },
        required: ['name', 'questionCount', 'weight'],
      },
    },
    evaluationRules: geminiField({ type: Type.ARRAY, items: { type: Type.STRING } }, 'Regras gerais de avaliação e pontuação.'),
    eliminationCriteria: geminiField({ type: Type.ARRAY, items: { type: Type.STRING } }, 'Critérios de eliminação previstos no edital.'),
    tiebreakerCriteria: geminiField({ type: Type.ARRAY, items: { type: Type.STRING } }, 'Critérios de desempate em ordem de prioridade.'),
    stages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: geminiField({ type: Type.STRING }, 'Nome da etapa.'),
          character: geminiField({ type: Type.STRING }, 'eliminatoria, classificatoria ou eliminatoria_e_classificatoria.'),
          scheduledDate: geminiField({ type: Type.STRING }, 'Data prevista da etapa.'),
        },
        required: ['name', 'character', 'scheduledDate'],
      },
    },
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          event: geminiField({ type: Type.STRING }, 'Descrição do evento do cronograma.'),
          date: geminiField({ type: Type.STRING }, 'Data ou período do evento.'),
        },
        required: ['event', 'date'],
      },
    },
  },
  required: [
    'organization',
    'examBoard',
    'examTitle',
    'noticeNumber',
    'sphere',
    'registrationPeriod',
    'examDate',
    'positions',
    'subjects',
    'evaluationRules',
    'eliminationCriteria',
    'tiebreakerCriteria',
    'stages',
    'schedule',
  ],
};

function createGeminiClient() {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) {
    throw new Error(
      'Chave GEMINI_API_KEY não configurada no servidor. Configure-a no painel de segredos do ambiente para executar a extração real de editais.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ExtractNoticeInput {
  noticeVersion: number;
  pdfBase64?: string;
  rawText?: string;
}

export interface ExtractNoticeOutput {
  modelName: string;
  structured: StructuredNoticeExtraction;
  rawTextResponse: string;
  overallConfidence: number;
  lowConfidenceCount: number;
}

export async function extractNoticeWithGemini(
  input: ExtractNoticeInput,
): Promise<ExtractNoticeOutput> {
  const ai = createGeminiClient();

  const instruction = `Você é um analista técnico especializado em editais de concursos públicos brasileiros.
Extraia exclusivamente informações comprovadamente presentes no documento enviado.
NUNCA invente datas, vagas, remunerações, requisitos ou resultados.
Quando um dado não constar no texto, informe "Não identificado no documento" (ou 0 / lista vazia), defina confidence <= 0.35 e explique brevemente em evidenceExcerpt.
Preencha noticeVersion com o número ${input.noticeVersion} em todos os campos.
Cada item deve citar a página de origem (sourcePage) quando identificável e um trecho curto literal de evidência (evidenceExcerpt).`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (input.pdfBase64) {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: input.pdfBase64,
      },
    });
    parts.push({
      text: `Analise o PDF do edital (versão ${input.noticeVersion}) e retorne o JSON estruturado rigorosamente conforme o esquema.`,
    });
  } else if (input.rawText && input.rawText.trim().length >= 30) {
    parts.push({
      text: `Analise o texto do edital (versão ${input.noticeVersion}) abaixo e retorne o JSON estruturado rigorosamente conforme o esquema:\n\n${input.rawText.slice(0, 120000)}`,
    });
  } else {
    throw new Error('Envie um arquivo PDF válido ou forneça ao menos 30 caracteres de texto do edital.');
  }

  const response = await ai.models.generateContent({
    model: GEMINI_NOTICE_MODEL,
    contents: { parts },
    config: {
      systemInstruction: instruction,
      responseMimeType: 'application/json',
      responseSchema: geminiResponseSchema,
    },
  });

  const rawTextResponse = (response.text ?? '').trim();
  if (!rawTextResponse) {
    throw new Error('O serviço Gemini retornou uma resposta vazia durante a análise do edital.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawTextResponse);
  } catch (error) {
    throw new Error('A resposta retornada pela IA não está em formato JSON válido.', {
      cause: error,
    });
  }

  const validated = structuredNoticeExtractionSchema.parse(
    parsedJson,
  ) as StructuredNoticeExtraction;
  const { overallConfidence, lowConfidenceCount } = summarizeExtractionConfidence(validated);

  return {
    modelName: GEMINI_NOTICE_MODEL,
    structured: validated,
    rawTextResponse,
    overallConfidence,
    lowConfidenceCount,
  };
}
