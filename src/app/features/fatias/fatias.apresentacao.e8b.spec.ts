import { textoDaVencida, vencidaDaLinha } from './fatias.apresentacao';

describe('[E8b] apresentação da Fatia vencida', () => {
  it('vencida vem da exclusão ou da liberação; sem o campo (flag desligada) não é vencida', () => {
    expect(vencidaDaLinha({ exclusao: { vencida: true, idadeDias: 45, prazoDias: 30 } } as never)).toEqual({ dias: 45, prazoDias: 30 });
    expect(vencidaDaLinha({ liberacao: { vencida: true, idadeDias: 31, prazoDias: 30 } } as never)).toEqual({ dias: 31, prazoDias: 30 });
    expect(vencidaDaLinha({ exclusao: { vencida: false, idadeDias: 10, prazoDias: 30 } } as never)).toBeNull();
    expect(vencidaDaLinha({ exclusao: { idadeDias: 99 } } as never)).toBeNull();
    expect(vencidaDaLinha({} as never)).toBeNull();
  });

  it('o texto diz "Vencida há N dias" e o prazo no apoio', () => {
    expect(textoDaVencida({ dias: 45, prazoDias: 30 })).toEqual({ rotulo: 'Vencida há 45 dias', apoio: 'Prazo da Aplicação: 30 dias' });
    expect(textoDaVencida({ dias: 31, prazoDias: 1 }).rotulo).toBe('Vencida há 31 dias');
    expect(textoDaVencida({ dias: 1, prazoDias: 30 }).rotulo).toBe('Vencida há 1 dia');
  });

  it('[E8b] sem prazoDias da API não inventa "0 dias": omite a linha de apoio', () => {
    const v = vencidaDaLinha({ exclusao: { vencida: true, idadeDias: 45 } } as never);
    expect(v).toEqual({ dias: 45, prazoDias: null });
    expect(textoDaVencida(v!).apoio).toBeNull();
  });
});
